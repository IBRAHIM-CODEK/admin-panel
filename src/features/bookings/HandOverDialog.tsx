// ---------------------------------------------------------------------
// Pop-up for handing the car to the customer (confirmed -> active).
//   1. The handover inspection: odometer, fuel, cleanliness, checklist.
//   2. The rental agreement: the customer reads it (it opens in a new
//      tab, ready to print) and types their full name to sign.
//   3. A reason for the logs.
// The database checks the licence and age again, saves all of this,
// and marks the car "in use".
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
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
import { CheckboxField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { handOverCar } from "@/services/rentalService";
import { InspectionFields } from "./InspectionFields";
import { buildInspectionRules, emptyInspection, toInspectionInput } from "./inspectionOptions";
import type { InspectionFormValues } from "./inspectionOptions";

interface HandOverValues extends InspectionFormValues {
  agreement_read: boolean;
  signed_name: string;
  reason: string;
}

const handOverSchema = Yup.object({
  ...buildInspectionRules(0),
  agreement_read: Yup.boolean().oneOf([true], "The customer must accept the agreement"),
  signed_name: Yup.string()
    .trim()
    .min(2, "Type the customer's full name")
    .max(120, "Use 120 characters or fewer")
    .required("Type the customer's full name"),
  reason: changeReasonRule,
});

interface HandOverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  // Filled in as the signature, to save typing (the customer checks it).
  customerName: string;
  // The car's last known odometer, to fill in the box. null = unknown.
  carOdometer: number | null;
  // Called after the car was handed over, to reload the page.
  onDone: () => void;
}

export function HandOverDialog({
  open,
  onOpenChange,
  bookingId,
  customerName,
  carOdometer,
  onDone,
}: HandOverDialogProps) {
  let startingOdometer = "";
  let odometerHint = "Read it from the car's dashboard.";
  if (carOdometer !== null) {
    startingOdometer = String(carOdometer);
    odometerHint = "Filled in from the car's last reading. Change it if the dashboard shows more.";
  }

  const initialValues: HandOverValues = {
    ...emptyInspection(startingOdometer),
    agreement_read: false,
    signed_name: customerName,
    reason: "",
  };

  async function handleSubmit(values: HandOverValues) {
    try {
      await handOverCar(bookingId, toInspectionInput(values), values.signed_name, values.reason);
      toast.success("Car handed over");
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
          <DialogTitle>Hand over car</DialogTitle>
          <DialogDescription>
            Walk around the car with the customer and record what you both see. Anything noted here
            isn't charged when the car comes back. The car will show as "in use".
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={handOverSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <InspectionFields
                odometerHint={odometerHint}
                fuelHint="The customer must bring it back with the same level, or pay for the difference."
              />

              <div className="flex flex-col gap-3 border-t pt-4">
                <h3 className="font-medium">Rental agreement</h3>
                <p className="text-sm text-muted-foreground">
                  Show the customer the agreement and let them read it.{" "}
                  <Link
                    to="/Bookings/$bookingId/agreement"
                    params={{ bookingId: bookingId }}
                    target="_blank"
                    className="font-medium underline underline-offset-4"
                  >
                    Open the agreement (new tab, printable)
                  </Link>
                </p>
                <CheckboxField
                  name="agreement_read"
                  label="The customer read and accepted the rental agreement"
                />
                {formik.touched.agreement_read && formik.errors.agreement_read && (
                  <p className="text-sm text-destructive">{formik.errors.agreement_read}</p>
                )}
                <TextField
                  name="signed_name"
                  label="Signed by (customer's full name)"
                  description="Saved on the booking with the date and the agreement version."
                />
              </div>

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
