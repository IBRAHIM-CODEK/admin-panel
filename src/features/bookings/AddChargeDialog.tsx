// ---------------------------------------------------------------------
// Pop-up to add an extra charge to a booking by hand, for example damage
// found after the return, or a toll. (Late return, fuel, extra km and
// cleaning are added automatically by "Take back car".)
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
import { SelectField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import { addCharge } from "@/services/rentalService";
import type { BookingChargeKind } from "@/types/database";
import { CHARGE_KIND_OPTIONS } from "./inspectionOptions";
import { withCurrency } from "@/lib/region";

const MAX_CHARGE = 100000;

function isAmountInRange(value: string | undefined): boolean {
  const amount = Number(value);
  return amount > 0 && amount <= MAX_CHARGE;
}

const chargeSchema = Yup.object({
  kind: Yup.string().required(),
  description: Yup.string()
    .trim()
    .max(300, "Use 300 characters or fewer")
    .required("Say what the charge is for"),
  amount: Yup.string()
    .required("Enter the amount")
    .test("amount-range", `Enter an amount above 0, up to ${MAX_CHARGE}`, isAmountInRange),
});

interface ChargeFormValues {
  kind: BookingChargeKind;
  description: string;
  amount: string;
}

interface AddChargeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  onDone: () => void;
}

export function AddChargeDialog({ open, onOpenChange, bookingId, onDone }: AddChargeDialogProps) {
  const initialValues: ChargeFormValues = { kind: "damage", description: "", amount: "" };

  async function handleSubmit(values: ChargeFormValues) {
    try {
      await addCharge(bookingId, {
        kind: values.kind,
        description: values.description,
        amount: Number(values.amount),
      });
      toast.success("Charge added");
      onDone();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a charge</DialogTitle>
          <DialogDescription>
            The customer owes this on top of the rental price. Record the payment for it under
            Payments (kind "Extra charge"). A charge can't be deleted, only waived.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={chargeSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-4">
              <SelectField name="kind" label="Kind" options={CHARGE_KIND_OPTIONS} />
              <TextField
                name="description"
                label="What for"
                placeholder="e.g. Cracked windscreen found after return"
              />
              <TextField
                name="amount"
                label={withCurrency("Amount")}
                help={
                  "Added to what the customer owes. A charge can be waived later with a reason; it is never deleted."
                }
                type="number"
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Add charge"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
