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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, showValue } from "@/lib/format";
import { useHasPermission } from "@/store/hooks";
import { answerCarQuery, deleteCarQuery } from "@/services/carQueriesService";
import type { CarQueryAnswerInput, CarQueryRow } from "@/services/carQueriesService";
import { CAR_QUERY_STATUS_OPTIONS } from "./carQueryOptions";
import { getAskedByName, getCarPlate } from "./carQueryText";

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
  reason: changeReasonRule,
});

// The form's values: the answer and status, plus the reason for the
// change (kept in the logs).
interface AnswerFormValues extends CarQueryAnswerInput {
  reason: string;
}

// Work out the starting values of the form.
function getInitialValues(carQuery: CarQueryRow): AnswerFormValues {
  let answer = "";
  if (carQuery.answer !== null) {
    answer = carQuery.answer;
  }

  // Answering an open query usually means marking it answered.
  let status = carQuery.status;
  if (status === "open") {
    status = "answered";
  }

  return { answer: answer, status: status, reason: "" };
}

interface CarQueryDialogProps {
  // The query to show. null = dialog closed.
  carQuery: CarQueryRow | null;
  onClose: () => void;
  // Called after the query was answered or deleted, to reload the table.
  onSaved: () => void;
}

export function CarQueryDialog({ carQuery, onClose, onSaved }: CarQueryDialogProps) {
  const canEdit = useHasPermission("queries.write");

  function handleOpenChange(open: boolean) {
    if (!open) {
      onClose();
    }
  }

  async function handleSubmit(values: AnswerFormValues) {
    if (carQuery === null) {
      return;
    }
    try {
      await answerCarQuery(carQuery.id, values, values.reason);
      toast.success("Query saved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleDelete(reason: string) {
    if (carQuery === null) {
      return;
    }
    try {
      await deleteCarQuery(carQuery.id, reason);
      toast.success("Query moved to the Archive");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (carQuery === null) {
    return null;
  }

  return (
    <Dialog open={true} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{carQuery.subject}</DialogTitle>
          <DialogDescription>Asked {formatDateTime(carQuery.created_at)}</DialogDescription>
        </DialogHeader>

        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={carQuery.status} />
          </DetailItem>
          <DetailItem label="Car">{getCarPlate(carQuery)}</DetailItem>
          <DetailItem label="Asked by">{getAskedByName(carQuery)}</DetailItem>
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
                <ChangeReasonField />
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
              description="The question and its answer move to the Archive. An admin with archive access can restore it from the Archive page."
              confirmLabel="Delete query"
              destructive
              onConfirm={handleDelete}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
