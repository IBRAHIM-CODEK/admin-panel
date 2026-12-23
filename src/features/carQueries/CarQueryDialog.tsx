// ---------------------------------------------------------------------
// Pop-up that shows one car query. Admins with "queries.write" also see
// a form to answer it, change its status, or delete it.
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SelectField, TextareaField } from "@/components/form/FormFields";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, showValue } from "@/lib/format";
import { useHasPermission } from "@/Redux/hooks";
import { answerCarQuery, deleteCarQuery } from "@/services/carQueriesService";
import type { CarQueryAnswerInput, CarQueryRow } from "@/services/carQueriesService";
import { CAR_QUERY_STATUS_OPTIONS } from "./carQueryOptions";

// Same rules as the database: an "answered" query must have an answer.
const answerSchema = Yup.object({
  answer: Yup.string()
    .trim()
    .max(5000, "Use 5000 characters or fewer")
    .when("status", {
      is: "answered",
      then: (schema) => schema.required("Write an answer before marking it answered"),
    }),
  status: Yup.string().oneOf(["open", "answered", "closed"]).required(),
});

// Work out the starting values of the form.
function getInitialValues(carQuery: CarQueryRow): CarQueryAnswerInput {
  let answer = "";
  if (carQuery.answer !== null) {
    answer = carQuery.answer;
  }

  // Answering an open query usually means marking it answered.
  let status = carQuery.status;
  if (status === "open") {
    status = "answered";
  }

  return { answer: answer, status: status };
}

interface CarQueryDialogProps {
  // null = dialog closed
  carQuery: CarQueryRow | null;
  onClose: () => void;
  // Called after the query was answered or deleted, to reload the table.
  onChanged: () => void;
}

export function CarQueryDialog({ carQuery, onClose, onChanged }: CarQueryDialogProps) {
  const canEdit = useHasPermission("queries.write");
  const isOpen = carQuery !== null;

  function handleOpenChange(open: boolean) {
    if (!open) {
      onClose();
    }
  }

  async function handleSubmit(values: CarQueryAnswerInput) {
    if (carQuery === null) {
      return;
    }
    try {
      await answerCarQuery(carQuery.id, values);
      toast.success("Query saved");
      onChanged();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleDelete() {
    if (carQuery === null) {
      return;
    }
    try {
      await deleteCarQuery(carQuery.id);
      toast.success("Query deleted");
      onChanged();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {carQuery !== null && (
          <>
            <DialogHeader>
              <DialogTitle>{carQuery.subject}</DialogTitle>
              <DialogDescription>Asked {formatDateTime(carQuery.created_at)}</DialogDescription>
            </DialogHeader>

            <DetailGrid>
              <DetailItem label="Status">
                <StatusBadge value={carQuery.status} />
              </DetailItem>
              <DetailItem label="Car">{getCarPlate(carQuery)}</DetailItem>
              <DetailItem label="Asked by">{getUserName(carQuery)}</DetailItem>
            </DetailGrid>

            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Message</span>
              <p className="text-sm whitespace-pre-wrap">{carQuery.message}</p>
            </div>

            {/* Read-only answer for admins who can't edit */}
            {!canEdit && (
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Answer</span>
                <p className="text-sm whitespace-pre-wrap">{showValue(carQuery.answer)}</p>
              </div>
            )}

            {canEdit && (
              <Formik
                initialValues={getInitialValues(carQuery)}
                validationSchema={answerSchema}
                onSubmit={handleSubmit}
              >
                {(formik) => (
                  <Form noValidate className="flex flex-col gap-4">
                    <TextareaField name="answer" label="Answer" placeholder="Write a reply" />
                    <SelectField name="status" label="Status" options={CAR_QUERY_STATUS_OPTIONS} />
                    <DialogFooter>
                      <Button type="submit" disabled={formik.isSubmitting}>
                        {formik.isSubmitting ? "Saving..." : "Save"}
                      </Button>
                    </DialogFooter>
                  </Form>
                )}
              </Formik>
            )}

            {/* Delete sits outside the form so it can never submit it */}
            {canEdit && (
              <div className="flex border-t pt-4">
                <ConfirmDialog
                  triggerLabel="Delete query"
                  title="Delete this query?"
                  description="The question and its answer will be removed. This cannot be undone."
                  confirmLabel="Delete query"
                  destructive
                  onConfirm={handleDelete}
                />
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// The car plate, or "—" for general questions not about one car.
export function getCarPlate(carQuery: CarQueryRow): string {
  if (carQuery.car !== null) {
    return carQuery.car.plate_number;
  }
  return "—";
}

// The name of the user who asked.
export function getUserName(carQuery: CarQueryRow): string {
  if (carQuery.user !== null) {
    return carQuery.user.full_name;
  }
  return "—";
}
