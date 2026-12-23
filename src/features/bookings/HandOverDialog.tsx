// ---------------------------------------------------------------------
// Pop-up for handing the car to the customer (confirmed -> active).
// Asks for the odometer reading as the car leaves, and a reason for the
// logs. The database then marks the car "in use" (and logs that with
// the same reason).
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
import { pickUpBooking } from "@/services/bookingsService";

// Same limit as the database constraint on odometer readings.
const MAX_ODOMETER_KM = 2000000;

function isOdometerInRange(value: string | undefined): boolean {
  const kilometres = Number(value);
  return Number.isInteger(kilometres) && kilometres >= 0 && kilometres <= MAX_ODOMETER_KM;
}

const handOverSchema = Yup.object({
  odometer_out: Yup.string()
    .required("Enter the odometer reading")
    .test("odometer-range", "Enter a whole number of kilometres", isOdometerInRange),
  reason: changeReasonRule,
});

interface HandOverValues {
  odometer_out: string;
  reason: string;
}

interface HandOverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  // The car's last known odometer, to fill in the box. null = unknown.
  carOdometer: number | null;
  // Called after the car was handed over, to reload the page.
  onDone: () => void;
}

export function HandOverDialog({
  open,
  onOpenChange,
  bookingId,
  carOdometer,
  onDone,
}: HandOverDialogProps) {
  let startingOdometer = "";
  let odometerHint = "Read it from the car's dashboard.";
  if (carOdometer !== null) {
    startingOdometer = String(carOdometer);
    odometerHint = "Filled in from the car's last reading. Change it if the dashboard shows more.";
  }

  async function handleSubmit(values: HandOverValues) {
    try {
      await pickUpBooking(bookingId, Number(values.odometer_out), values.reason);
      toast.success("Car handed over");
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
          <DialogTitle>Hand over car</DialogTitle>
          <DialogDescription>
            Check the odometer as the customer drives away. The car will show as "in use".
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={{ odometer_out: startingOdometer, reason: "" }}
          validationSchema={handOverSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <TextField
                name="odometer_out"
                label="Odometer out (km)"
                type="number"
                description={odometerHint}
              />
              <ChangeReasonField />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Hand over car"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
