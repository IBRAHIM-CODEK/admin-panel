// ---------------------------------------------------------------------
// The inspection part of the "Hand over car" and "Take back car" forms:
// odometer, fuel, cleanliness, a short checklist and damage notes.
// Use inside <Formik> with InspectionFormValues (inspectionOptions.ts).
// ---------------------------------------------------------------------
import { CheckboxField, SelectField, TextField, TextareaField } from "@/components/form/FormFields";
import { CLEANLINESS_OPTIONS } from "./inspectionOptions";

interface InspectionFieldsProps {
  odometerHint: string;
  fuelHint: string;
}

export function InspectionFields({ odometerHint, fuelHint }: InspectionFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="odometer_km"
          label="Odometer (km)"
          type="number"
          description={odometerHint}
        />
        <TextField
          name="fuel_percent"
          label="Fuel or battery (%)"
          type="number"
          description={fuelHint}
        />
      </div>
      <SelectField name="cleanliness" label="Cleanliness" options={CLEANLINESS_OPTIONS} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">
          Checklist (untick anything that isn't right)
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <CheckboxField name="exterior_ok" label="Body and windows: no new damage" />
          <CheckboxField name="interior_ok" label="Seats and interior: fine" />
          <CheckboxField name="tyres_ok" label="Tyres: fine" />
          <CheckboxField name="lights_ok" label="Lights and warning lights: fine" />
        </div>
      </fieldset>

      <TextareaField
        name="damage_notes"
        label="Damage and notes (optional)"
        placeholder="e.g. Small scratch on the rear bumper, left side"
        rows={3}
      />
    </div>
  );
}
