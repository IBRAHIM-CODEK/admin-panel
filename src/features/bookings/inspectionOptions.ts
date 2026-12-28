// ---------------------------------------------------------------------
// Options, labels and form rules for handover / return inspections and
// for extra charges. Values must match the database checks.
// ---------------------------------------------------------------------
import * as Yup from "yup";
import type { InspectionInput } from "@/services/rentalService";
import type { BookingChargeKind, InspectionCleanliness } from "@/types/database";
import type { SelectOption } from "@/types/options";
import { distanceUnit } from "@/lib/region";

// Same limit as the database constraint on odometer readings.
export const MAX_ODOMETER_KM = 2000000;

export const CLEANLINESS_OPTIONS: SelectOption[] = [
  { value: "clean", label: "Clean" },
  { value: "acceptable", label: "Acceptable" },
  { value: "dirty", label: "Dirty (needs cleaning)" },
];

// The kinds an admin can add by hand.
export const CHARGE_KIND_OPTIONS: SelectOption[] = [
  { value: "damage", label: "Damage" },
  { value: "toll", label: "Toll" },
  { value: "traffic_fine", label: "Traffic fine" },
  { value: "cleaning", label: "Cleaning" },
  { value: "fuel", label: "Fuel / charging" },
  { value: "other", label: "Other" },
];

const CHARGE_KIND_LABELS: Record<BookingChargeKind, string> = {
  late_return: "Late return",
  fuel: "Fuel / charging",
  extra_km: "Extra kilometres",
  cleaning: "Cleaning",
  damage: "Damage",
  traffic_fine: "Traffic fine",
  toll: "Toll",
  one_way: "One-way fee",
  other: "Other",
};

export function getChargeKindLabel(kind: BookingChargeKind): string {
  return CHARGE_KIND_LABELS[kind];
}

export function getCleanlinessLabel(cleanliness: InspectionCleanliness): string {
  for (const option of CLEANLINESS_OPTIONS) {
    if (option.value === cleanliness) {
      return option.label;
    }
  }
  return cleanliness;
}

// The inspection part of the handover and return forms. Numbers are
// text because that is what the inputs give.
export interface InspectionFormValues {
  odometer_km: string;
  fuel_percent: string;
  cleanliness: InspectionCleanliness;
  exterior_ok: boolean;
  interior_ok: boolean;
  tyres_ok: boolean;
  lights_ok: boolean;
  damage_notes: string;
}

export function emptyInspection(odometer: string): InspectionFormValues {
  return {
    odometer_km: odometer,
    fuel_percent: "100",
    cleanliness: "clean",
    exterior_ok: true,
    interior_ok: true,
    tyres_ok: true,
    lights_ok: true,
    damage_notes: "",
  };
}

function isFuelInRange(value: string | undefined): boolean {
  const percent = Number(value);
  return Number.isInteger(percent) && percent >= 0 && percent <= 100;
}

// Rules for the inspection fields. lowestOdometer: the reading can't be
// lower than this (the handover reading, at return).
export function buildInspectionRules(lowestOdometer: number) {
  function isOdometerOk(value: string | undefined): boolean {
    const reading = Number(value);
    return Number.isInteger(reading) && reading >= lowestOdometer && reading <= MAX_ODOMETER_KM;
  }

  let odometerMessage = "Enter a whole number";
  if (lowestOdometer > 0) {
    odometerMessage = `The car left with ${lowestOdometer} ${distanceUnit()}, so enter ${lowestOdometer} or more`;
  }

  return {
    odometer_km: Yup.string()
      .required("Enter the odometer reading")
      .test("odometer", odometerMessage, isOdometerOk),
    fuel_percent: Yup.string()
      .required("Enter the fuel or battery level")
      .test("fuel", "Enter a whole number from 0 to 100", isFuelInRange),
    damage_notes: Yup.string().trim().max(2000, "Use 2000 characters or fewer"),
  };
}

// Turn the form values into what the service sends.
export function toInspectionInput(values: InspectionFormValues): InspectionInput {
  return {
    odometer_km: Number(values.odometer_km),
    fuel_percent: Number(values.fuel_percent),
    cleanliness: values.cleanliness,
    exterior_ok: values.exterior_ok,
    interior_ok: values.interior_ok,
    tyres_ok: values.tyres_ok,
    lights_ok: values.lights_ok,
    damage_notes: values.damage_notes.trim(),
  };
}
