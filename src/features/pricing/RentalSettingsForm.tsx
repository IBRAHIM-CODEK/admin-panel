// ---------------------------------------------------------------------
// The rental fees, the rental agreement, the country and currency, the
// tax, the business details for receipts and invoices, and the laws the
// website names (table rental_settings).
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
import { distanceUnit, withCurrency } from "@/lib/region";
import { updateRentalSettings } from "@/services/pricingService";
import type { DistanceUnit, RentalSettings } from "@/types/database";
import { RegionFields } from "./RegionFields";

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
  country_code: string;
  currency_code: string;
  time_zone: string;
  distance_unit: DistanceUnit;
  // The SelectField holds text: "7" is July.
  financial_year_start_month: string;
  tax_name: string;
  tax_rate: NumberBox;
  tax_number_label: string;
  business_name: string;
  business_tax_number: string;
  business_address: string;
  business_email: string;
  business_phone: string;
  privacy_law_name: string;
  privacy_regulator_name: string;
  privacy_regulator_url: string;
  consumer_law_name: string;
  consumer_regulator_name: string;
  consumer_regulator_url: string;
  reason: string;
}

// "" -> null, for the optional text boxes.
function emptyToNull(value: string): string | null {
  const text = value.trim();
  if (text === "") {
    return null;
  }
  return text;
}

// The highest fee the database takes. High, because in some currencies
// an ordinary fee is in the hundreds of thousands.
const MAX_FEE = 1_000_000_000;

// An optional name of a law or regulator.
const lawNameRule = Yup.string()
  .trim()
  .min(2, "Use at least 2 characters")
  .max(150, "Use 150 characters or fewer");

const webLinkRule = Yup.string()
  .trim()
  .matches(/^https:\/\/[^\s]+$/, "The link must start with https://")
  .max(300, "Use 300 characters or fewer");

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
  refuel_fee_per_percent: numberBetween(0, MAX_FEE),
  cleaning_fee: numberBetween(0, MAX_FEE),
  daily_km_allowance: numberBetween(0, 10000).integer("Whole numbers only"),
  extra_km_fee: numberBetween(0, MAX_FEE),
  minimum_driver_age: numberBetween(16, 99).integer("Whole years only"),
  fine_admin_fee: numberBetween(0, MAX_FEE),
  agreement_version: Yup.string()
    .trim()
    .max(20, "Use 20 characters or fewer")
    .required("Enter a version, e.g. 1.1"),
  agreement_text: Yup.string()
    .trim()
    .min(20, "Use at least 20 characters")
    .max(20000, "Use 20,000 characters or fewer")
    .required("Enter the agreement"),
  country_code: Yup.string().required("Pick a country"),
  currency_code: Yup.string().required("Pick a currency"),
  time_zone: Yup.string().required("Pick a time zone"),
  tax_name: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(30, "Use 30 characters or fewer")
    .required("Enter the tax's name, e.g. VAT"),
  tax_rate: numberBetween(0, 50),
  tax_number_label: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(40, "Use 40 characters or fewer")
    .required("Enter its name, e.g. VAT number"),
  business_name: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(120, "Use 120 characters or fewer")
    .required("Enter the business name"),
  business_tax_number: Yup.string()
    .trim()
    .matches(
      /^[A-Za-z0-9][A-Za-z0-9 ./-]{1,38}[A-Za-z0-9]$/,
      "Use 3 to 40 letters, numbers, spaces, dots, dashes or slashes",
    ),
  business_address: Yup.string().trim().max(300, "Use 300 characters or fewer"),
  business_email: Yup.string().trim().email("Enter a valid email"),
  business_phone: Yup.string().trim().max(30, "Use 30 characters or fewer"),
  privacy_law_name: lawNameRule,
  privacy_regulator_name: lawNameRule,
  privacy_regulator_url: webLinkRule,
  consumer_law_name: lawNameRule,
  consumer_regulator_name: lawNameRule,
  consumer_regulator_url: webLinkRule,
  reason: changeReasonRule,
});

// A text that may be null in the database, for a text box.
function orEmpty(value: string | null): string {
  if (value === null) {
    return "";
  }
  return value;
}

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
    country_code: settings.country_code,
    currency_code: settings.currency_code,
    time_zone: settings.time_zone,
    distance_unit: settings.distance_unit,
    financial_year_start_month: String(settings.financial_year_start_month),
    tax_name: settings.tax_name,
    tax_rate: String(settings.tax_rate),
    tax_number_label: settings.tax_number_label,
    business_name: settings.business_name,
    business_tax_number: orEmpty(settings.business_tax_number),
    business_address: orEmpty(settings.business_address),
    business_email: orEmpty(settings.business_email),
    business_phone: orEmpty(settings.business_phone),
    privacy_law_name: orEmpty(settings.privacy_law_name),
    privacy_regulator_name: orEmpty(settings.privacy_regulator_name),
    privacy_regulator_url: orEmpty(settings.privacy_regulator_url),
    consumer_law_name: orEmpty(settings.consumer_law_name),
    consumer_regulator_name: orEmpty(settings.consumer_regulator_name),
    consumer_regulator_url: orEmpty(settings.consumer_regulator_url),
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
          country_code: values.country_code,
          currency_code: values.currency_code,
          time_zone: values.time_zone,
          distance_unit: values.distance_unit,
          financial_year_start_month: Number(values.financial_year_start_month),
          tax_name: values.tax_name.trim(),
          tax_rate: Number(values.tax_rate),
          tax_number_label: values.tax_number_label.trim(),
          business_name: values.business_name.trim(),
          business_tax_number: emptyToNull(values.business_tax_number),
          business_address: emptyToNull(values.business_address),
          business_email: emptyToNull(values.business_email),
          business_phone: emptyToNull(values.business_phone),
          privacy_law_name: emptyToNull(values.privacy_law_name),
          privacy_regulator_name: emptyToNull(values.privacy_regulator_name),
          privacy_regulator_url: emptyToNull(values.privacy_regulator_url),
          consumer_law_name: emptyToNull(values.consumer_law_name),
          consumer_regulator_name: emptyToNull(values.consumer_regulator_name),
          consumer_regulator_url: emptyToNull(values.consumer_regulator_url),
        },
        values.reason,
      );
      toast.success("Pricing settings saved");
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
          <RegionFields settings={settings} />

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
                  label={withCurrency("Refuel fee per % missing")}
                  type="number"
                />
                <TextField name="cleaning_fee" label={withCurrency("Cleaning fee")} type="number" />
                <TextField
                  name="daily_km_allowance"
                  label={`Free ${distanceUnit()} per day`}
                  type="number"
                  description="0 = unlimited."
                />
                <TextField
                  name="extra_km_fee"
                  label={withCurrency(`Fee per extra ${distanceUnit()}`)}
                  type="number"
                />
                <TextField
                  name="fine_admin_fee"
                  label={withCurrency("Fine admin fee")}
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

          <InfoCard title="Business and tax">
            <FieldGroup className="gap-4">
              <p className="text-sm text-muted-foreground">
                Shown on receipts and invoices. Prices include the tax. An invoice can only be
                issued once the tax number is filled in, unless the tax rate is 0.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  name="tax_name"
                  label="Tax name"
                  placeholder="VAT"
                  description="What customers know it as: VAT, GST, Sales tax..."
                />
                <TextField
                  name="tax_rate"
                  label="Tax rate (%)"
                  type="number"
                  description="Used for new invoices and receipts. 0 = no tax."
                />
                <TextField
                  name="tax_number_label"
                  label="Name of your tax number"
                  placeholder="VAT number"
                />
                <TextField name="business_tax_number" label="Your tax number" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name="business_name" label="Business name" />
                <TextField name="business_address" label="Address (optional)" />
                <TextField name="business_email" label="Email (optional)" type="email" />
                <TextField name="business_phone" label="Phone (optional)" type="tel" />
              </div>
            </FieldGroup>
          </InfoCard>

          <InfoCard title="Laws named on the website">
            <FieldGroup className="gap-4">
              <p className="text-sm text-muted-foreground">
                The website&apos;s legal pages name these, and tell customers who to contact if a
                complaint isn&apos;t solved. All optional: a page leaves out what is empty. Have a
                local lawyer check the pages.
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField name="privacy_law_name" label="Privacy law" placeholder="UK GDPR" />
                <TextField name="privacy_regulator_name" label="Privacy regulator" />
                <TextField
                  name="privacy_regulator_url"
                  label="Its website"
                  type="url"
                  placeholder="https://..."
                />
                <TextField name="consumer_law_name" label="Consumer law" />
                <TextField name="consumer_regulator_name" label="Consumer regulator" />
                <TextField
                  name="consumer_regulator_url"
                  label="Its website"
                  type="url"
                  placeholder="https://..."
                />
              </div>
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
                  {formik.isSubmitting ? "Saving..." : "Save settings"}
                </Button>
              </div>
            </FieldGroup>
          </InfoCard>
        </Form>
      )}
    </Formik>
  );
}
