// ---------------------------------------------------------------------
// Pop-up for taking the car back from the customer (active -> completed).
// The admin records the return inspection (and prices any new damage).
// The database then completes the booking, marks the car "available",
// saves the new odometer reading, and adds the extra charges the rules
// call for: late return, missing fuel, extra km and cleaning (the fees
// are set on the Pricing page).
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
import { TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { takeBackCar } from "@/services/rentalService";
import { InspectionFields } from "./InspectionFields";
import { buildInspectionRules, emptyInspection, toInspectionInput } from "./inspectionOptions";
import type { InspectionFormValues } from "./inspectionOptions";
import { formatDistance, withCurrency } from "@/lib/region";

const MAX_DAMAGE_AMOUNT = 100000;

interface TakeBackValues extends InspectionFormValues {
  // "" = no new damage to charge
  damage_amount: string;
  reason: string;
}

function isEmptyOrDamageInRange(value: string | undefined): boolean {
  if (value === undefined || value.trim() === "") {
    return true;
  }
  const amount = Number(value);
  return amount >= 0 && amount <= MAX_DAMAGE_AMOUNT;
}

function buildTakeBackSchema(odometerOut: number | null) {
  let lowestReading = 0;
  if (odometerOut !== null) {
    lowestReading = odometerOut;
  }
  return Yup.object({
    ...buildInspectionRules(lowestReading),
    damage_amount: Yup.string().test(
      "damage-range",
      `Enter an amount from 0 to ${MAX_DAMAGE_AMOUNT}`,
      isEmptyOrDamageInRange,
    ),
    reason: changeReasonRule,
  });
}

// "3 extra charges were added" / "No extra charges".
function describeCharges(count: number): string {
  if (count === 0) {
    return "Car taken back. No extra charges.";
  }
  if (count === 1) {
    return "Car taken back. 1 extra charge was added to the booking.";
  }
  return `Car taken back. ${count} extra charges were added to the booking.`;
}

interface TakeBackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  // The reading when the car was handed over. null = not recorded.
  odometerOut: number | null;
  // The fuel level when the car left. null = no handover inspection.
  fuelOut: number | null;
  // Called after the car was taken back, to reload the page.
  onDone: () => void;
}

export function TakeBackDialog({
  open,
  onOpenChange,
  bookingId,
  odometerOut,
  fuelOut,
  onDone,
}: TakeBackDialogProps) {
  let odometerHint = "Read it from the car's dashboard.";
  if (odometerOut !== null) {
    odometerHint = `It was ${formatDistance(odometerOut)} when the car left.`;
  }
  let fuelHint = "Less than when it left is charged automatically.";
  if (fuelOut !== null) {
    fuelHint = `It left at ${fuelOut}%. Less than that is charged automatically.`;
  }

  const initialValues: TakeBackValues = {
    ...emptyInspection(""),
    damage_amount: "",
    reason: "",
  };

  async function handleSubmit(values: TakeBackValues) {
    let damageAmount: number | null = null;
    if (String(values.damage_amount).trim() !== "") {
      damageAmount = Number(values.damage_amount);
    }
    try {
      const chargeCount = await takeBackCar(
        bookingId,
        toInspectionInput(values),
        damageAmount,
        values.reason,
      );
      toast.success(describeCharges(chargeCount));
      onDone();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Take back car</DialogTitle>
          <DialogDescription>
            Check the car with the customer. Saving completes the booking, makes the car "available"
            again, and adds any late, fuel, kilometre or cleaning charges automatically.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={buildTakeBackSchema(odometerOut)}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <InspectionFields odometerHint={odometerHint} fuelHint={fuelHint} />
              <TextField
                name="damage_amount"
                label={withCurrency("Charge for new damage", "optional")}
                type="number"
                description="Leave empty if there is no new damage. The notes above become the charge's description."
              />
              <ChangeReasonField />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Take back car"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
