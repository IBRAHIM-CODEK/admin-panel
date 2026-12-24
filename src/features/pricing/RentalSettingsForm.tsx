// ---------------------------------------------------------------------
// The rental fees and the rental agreement (table rental_settings).
// take_back_car() uses these fees for the automatic extra charges, and
// the agreement text is what the customer signs at handover.
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { TextareaField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { InfoCard } from "@/components/shared/InfoCard";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { updateRentalSettings } from "@/services/pricingService";
import type { RentalSettings } from "@/types/database";

// Number boxes give Formik numbers once typed, strings before.
type NumberBox = string | number;

interface SettingsFormValues {
  late_grace_minutes: NumberBox;
  refuel_fee_per_percent: NumberBox;
  cleaning_fee: NumberBox;
  daily_km_allowance: NumberBox;
  extra_km_fee: NumberBox;
  minimum_driver_age: NumberBox;
  fine_admin_fee: NumberBox;
  agreement_version: string;
  agreement_text: string;
  reason: string;
}

// A number between low and high (same limits as the database).
function numberBetween(low: number, high: number) {
  return Yup.number()
    .typeError("Enter a number")
    .min(low, `At least ${low}`)
    .max(high, `At most ${high}`)
    .required("Enter a number");
}

const settingsSchema = Yup.object({
  late_grace_minutes: numberBetween(0, 1440).integer("Whole minutes only"),
  refuel_fee_per_percent: numberBetween(0, 100),
  cleaning_fee: numberBetween(0, 10000),
  daily_km_allowance: numberBetween(0, 10000).integer("Whole km only"),
  extra_km_fee: numberBetween(0, 100),
  minimum_driver_age: numberBetween(16, 99).integer("Whole years only"),
  fine_admin_fee: numberBetween(0, 1000),
  agreement_version: Yup.string()
    .trim()
    .max(20, "Use 20 characters or fewer")
    .required("Enter a version, e.g. 1.1"),
  agreement_text: Yup.string()
    .trim()
    .min(20, "Use at least 20 characters")
    .max(20000, "Use 20,000 characters or fewer")
    .required("Enter the agreement"),
  reason: changeReasonRule,
});

function getInitialValues(settings: RentalSettings): SettingsFormValues {
  return {
    late_grace_minutes: String(settings.late_grace_minutes),
    refuel_fee_per_percent: String(settings.refuel_fee_per_percent),
    cleaning_fee: String(settings.cleaning_fee),
    daily_km_allowance: String(settings.daily_km_allowance),
    extra_km_fee: String(settings.extra_km_fee),
    minimum_driver_age: String(settings.minimum_driver_age),
    fine_admin_fee: String(settings.fine_admin_fee),
    agreement_version: settings.agreement_version,
    agreement_text: settings.agreement_text,
    reason: "",
  };
}

interface RentalSettingsFormProps {
  settings: RentalSettings;
  onSaved: () => void;
}

export function RentalSettingsForm({ settings, onSaved }: RentalSettingsFormProps) {
  async function handleSubmit(values: SettingsFormValues) {
    try {
      await updateRentalSettings(
        {
          late_grace_minutes: Number(values.late_grace_minutes),
          refuel_fee_per_percent: Number(values.refuel_fee_per_percent),
          cleaning_fee: Number(values.cleaning_fee),
          daily_km_allowance: Number(values.daily_km_allowance),
          extra_km_fee: Number(values.extra_km_fee),
          minimum_driver_age: Number(values.minimum_driver_age),
          fine_admin_fee: Number(values.fine_admin_fee),
          agreement_version: values.agreement_version.trim(),
          agreement_text: values.agreement_text.trim(),
        },
        values.reason,
      );
      toast.success("Rental fees and agreement saved");
      onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Formik
      // A new `key` after saving resets the form to the saved values.
      key={settings.updated_at}
      initialValues={getInitialValues(settings)}
      validationSchema={settingsSchema}
      onSubmit={handleSubmit}
    >
      {(formik) => (
        <Form noValidate className="flex flex-col gap-6">
          <InfoCard title="Fees added when a car comes back">
            <FieldGroup className="gap-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <TextField
                  name="late_grace_minutes"
                  label="Late return grace (minutes)"
                  type="number"
                  description="After this, each started day late costs one more day."
                />
                <TextField
                  name="refuel_fee_per_percent"
                  label="Refuel fee ($ per % missing)"
                  type="number"
                />
                <TextField name="cleaning_fee" label="Cleaning fee ($)" type="number" />
                <TextField
                  name="daily_km_allowance"
                  label="Free km per day"
                  type="number"
                  description="0 = unlimited."
                />
                <TextField name="extra_km_fee" label="Extra km fee ($ per km)" type="number" />
                <TextField
                  name="fine_admin_fee"
                  label="Fine admin fee ($)"
                  type="number"
                  description="Added to each traffic fine charged to a customer."
                />
              </div>
            </FieldGroup>
          </InfoCard>

          <InfoCard title="Drivers">
            <FieldGroup className="gap-4 sm:max-w-xs">
              <TextField
                name="minimum_driver_age"
                label="Minimum driver age"
                type="number"
                description="A car can't be handed over to a younger customer."
              />
            </FieldGroup>
          </InfoCard>

          <InfoCard title="Rental agreement">
            <FieldGroup className="gap-4">
              <TextField
                name="agreement_version"
                label="Version"
                description="Change it when the terms change. Each booking keeps the version its customer signed."
              />
              <TextareaField name="agreement_text" label="Terms (one per line)" rows={12} />
            </FieldGroup>
          </InfoCard>

          <InfoCard title="Save changes">
            <FieldGroup className="gap-4">
              <p className="text-sm text-muted-foreground">
                Last changed {formatDateTime(settings.updated_at)}. New fees apply to cars taken
                back from now on.
              </p>
              <ChangeReasonField />
              <div>
                <Button type="submit" disabled={formik.isSubmitting || !formik.dirty}>
                  {formik.isSubmitting ? "Saving..." : "Save fees and agreement"}
                </Button>
              </div>
            </FieldGroup>
          </InfoCard>
        </Form>
      )}
    </Formik>
  );
}
