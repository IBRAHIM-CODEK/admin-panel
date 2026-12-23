// ---------------------------------------------------------------------
// Pop-up for taking the car back from the customer (active -> completed).
// Asks for the odometer reading on return, and a reason for the logs.
// The database then marks the car "available" and saves the new reading
// on the car (and logs that with the same reason).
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
import { returnBooking } from "@/services/bookingsService";

// Same limit as the database constraint on odometer readings.
const MAX_ODOMETER_KM = 2000000;

// The reading can't be lower than when the car left (the database
// refuses it too). Unknown odometer out = anything from 0.
function buildTakeBackSchema(odometerOut: number | null) {
  let lowestReading = 0;
  let tooLowMessage = "Enter 0 or more";
  if (odometerOut !== null) {
    lowestReading = odometerOut;
    tooLowMessage = `The car left with ${odometerOut} km, so enter ${odometerOut} or more`;
  }

  function isWholeNumber(value: string | undefined): boolean {
    return Number.isInteger(Number(value));
  }

  function isNotBelowOdometerOut(value: string | undefined): boolean {
    return Number(value) >= lowestReading;
  }

  function isNotTooHigh(value: string | undefined): boolean {
    return Number(value) <= MAX_ODOMETER_KM;
  }

  return Yup.object({
    odometer_in: Yup.string()
      .required("Enter the odometer reading")
      .test("whole-number", "Enter a whole number of kilometres", isWholeNumber)
      .test("not-below-out", tooLowMessage, isNotBelowOdometerOut)
      .test("not-too-high", `Enter at most ${MAX_ODOMETER_KM}`, isNotTooHigh),
    reason: changeReasonRule,
  });
}

interface TakeBackValues {
  odometer_in: string;
  reason: string;
}

interface TakeBackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  // The reading when the car was handed over. null = not recorded.
  odometerOut: number | null;
  // Called after the car was taken back, to reload the page.
  onDone: () => void;
}

export function TakeBackDialog({
  open,
  onOpenChange,
  bookingId,
  odometerOut,
  onDone,
}: TakeBackDialogProps) {
  let odometerHint = "Read it from the car's dashboard.";
  if (odometerOut !== null) {
    odometerHint = `It was ${odometerOut} km when the car left.`;
  }

  async function handleSubmit(values: TakeBackValues) {
    try {
      await returnBooking(bookingId, Number(values.odometer_in), values.reason);
      toast.success("Car taken back. The booking is completed.");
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
          <DialogTitle>Take back car</DialogTitle>
          <DialogDescription>
            Check the odometer when the customer returns the car. The car will show as "available"
            again.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={{ odometer_in: "", reason: "" }}
          validationSchema={buildTakeBackSchema(odometerOut)}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <TextField
                name="odometer_in"
                label="Odometer in (km)"
                type="number"
                description={odometerHint}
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
