// ---------------------------------------------------------------------
// Pop-up form to enter a traffic fine or toll, or edit one.
// Pass `fine={null}` to add. When saved, the database finds the rental
// that had the car at that moment, so the fine can be charged to that
// customer.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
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
import { FieldGroup } from "@/components/ui/field";
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { buildCarChoiceOptions } from "@/features/cars/carOptions";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { fetchCarChoices } from "@/services/carsService";
import type { CarChoice } from "@/services/carsService";
import { createFine, setFineStatus, updateFine } from "@/services/finesService";
import type { FineRow } from "@/services/finesService";
import type { FineOffenceType, FineStatus } from "@/types/database";
import { FINE_OFFENCE_OPTIONS, FINE_STATUS_OPTIONS } from "./fineOptions";
import { fromDateTimeInputValue, toDateTimeInputValue } from "@/lib/businessTime";
import { withCurrency } from "@/lib/region";

interface FineFormValues {
  car_id: string;
  // From <input type="datetime-local">
  offence_at: string;
  offence_type: FineOffenceType;
  issuer: string;
  notice_number: string;
  amount: string | number;
  due_date: string;
  status: FineStatus;
  notes: string;
  reason: string;
}

const fineSchema = Yup.object({
  car_id: Yup.string().required("Pick the car"),
  offence_at: Yup.string()
    .required("Enter when it happened")
    .test("not-future", "This is in the future", (value) => {
      if (value === undefined || value === "") {
        return true;
      }
      return !dayjs(fromDateTimeInputValue(value)).isAfter(dayjs());
    }),
  offence_type: Yup.string().required(),
  issuer: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(120, "Use 120 characters or fewer")
    .required("Enter who sent it"),
  notice_number: Yup.string()
    .trim()
    .max(60, "Use 60 characters or fewer")
    .required("Enter the notice number"),
  amount: Yup.number()
    .typeError("Enter an amount")
    .moreThan(0, "More than 0")
    .max(1_000_000_000, "At most 1,000,000,000")
    .required("Enter the amount"),
  notes: Yup.string().max(1000, "Use 1,000 characters or fewer"),
});

const editFineSchema = fineSchema.shape({ reason: changeReasonRule });

function getInitialValues(fine: FineRow | null): FineFormValues {
  if (fine === null) {
    return {
      car_id: "",
      offence_at: "",
      offence_type: "speeding",
      issuer: "",
      notice_number: "",
      amount: "",
      due_date: "",
      status: "received",
      notes: "",
      reason: "",
    };
  }
  let dueDate = "";
  if (fine.due_date !== null) {
    dueDate = fine.due_date;
  }
  let notes = "";
  if (fine.notes !== null) {
    notes = fine.notes;
  }
  return {
    car_id: fine.car_id,
    offence_at: toDateTimeInputValue(fine.offence_at),
    offence_type: fine.offence_type,
    issuer: fine.issuer,
    notice_number: fine.notice_number,
    amount: String(fine.amount),
    due_date: dueDate,
    status: fine.status,
    notes: notes,
    reason: "",
  };
}

// fine = the fine being edited, or null. The date box has no seconds,
// so an unchanged box keeps the saved time exactly (otherwise the
// database would think the time changed and look for the rental again).
function toFineInput(values: FineFormValues, fine: FineRow | null) {
  let offenceAt = fromDateTimeInputValue(values.offence_at);
  if (fine !== null && values.offence_at === toDateTimeInputValue(fine.offence_at)) {
    offenceAt = fine.offence_at;
  }
  return {
    car_id: values.car_id,
    offence_at: offenceAt,
    offence_type: values.offence_type,
    issuer: values.issuer,
    notice_number: values.notice_number,
    amount: Number(values.amount),
    due_date: values.due_date,
    notes: values.notes,
  };
}

interface FineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = enter a new fine
  fine: FineRow | null;
  onSaved: () => void;
}

export function FineFormDialog({ open, onOpenChange, fine, onSaved }: FineFormDialogProps) {
  const [cars, setCars] = useState<CarChoice[]>([]);

  useEffect(() => {
    fetchCarChoices()
      .then(setCars)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  // A charged fine is on the customer's booking: its car and time are
  // fixed, and its status can't be changed here (waive the charge
  // on the booking instead).
  const isCharged = fine !== null && fine.status === "charged";

  async function handleSubmit(values: FineFormValues) {
    try {
      if (fine === null) {
        const saved = await createFine(toFineInput(values, null));
        if (saved.booking !== null && saved.customer !== null) {
          toast.success(
            `Fine saved. ${saved.customer.full_name} had the car (${saved.booking.booking_number}).`,
          );
        } else {
          toast.warning("Fine saved, but no rental had this car at that time.");
        }
      } else {
        await updateFine(fine.id, toFineInput(values, fine), values.reason);
        if (values.status !== fine.status) {
          await setFineStatus(fine.id, values.status, values.reason);
        }
        toast.success("Fine updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let title = "Enter a fine or toll";
  let schema = fineSchema;
  if (fine !== null) {
    title = `Fine ${fine.notice_number}`;
    schema = editFineSchema;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Copy the details from the notice. The rental that had the car at that time is found for
            you.
          </DialogDescription>
        </DialogHeader>
        <Formik
          initialValues={getInitialValues(fine)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <SelectField
                  name="car_id"
                  label="Car"
                  options={buildCarChoiceOptions(cars, "Pick the car")}
                  disabled={isCharged}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="offence_at"
                    label="Date and time of offence"
                    help={
                      "Used to find the booking that had the car at that time, and so the customer."
                    }
                    type="datetime-local"
                    disabled={isCharged}
                  />
                  <SelectField name="offence_type" label="Offence" options={FINE_OFFENCE_OPTIONS} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="issuer" label="Sent by" placeholder="Transport for NSW" />
                  <TextField name="notice_number" label="Notice number" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="amount" label={withCurrency("Amount")} type="number" />
                  <TextField name="due_date" label="Pay or nominate by (optional)" type="date" />
                </div>
                {fine !== null && !isCharged && (
                  <SelectField name="status" label="Status" options={FINE_STATUS_OPTIONS} />
                )}
                <TextareaField name="notes" label="Notes (optional)" rows={3} />
                {fine !== null && <ChangeReasonField />}
              </FieldGroup>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
