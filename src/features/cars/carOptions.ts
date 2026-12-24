// ---------------------------------------------------------------------
// Dropdown options for cars. Values must match the database checks.
// ---------------------------------------------------------------------
import type { CarChoice } from "@/services/carsService";
import type { SelectOption } from "@/types/options";

// For the create/edit form.
export const CAR_STATUS_OPTIONS: SelectOption[] = [
  { value: "available", label: "Available" },
  { value: "in_use", label: "In use" },
  { value: "maintenance", label: "Maintenance" },
  { value: "inactive", label: "Inactive" },
];

// For the filter above the table (has an extra "All" choice).
export const CAR_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...CAR_STATUS_OPTIONS,
];

// Size / class of car. Customers search by this on the website.
export const CAR_CATEGORY_OPTIONS: SelectOption[] = [
  { value: "economy", label: "Economy" },
  { value: "compact", label: "Compact" },
  { value: "midsize", label: "Midsize" },
  { value: "suv", label: "SUV" },
  { value: "van", label: "Van" },
  { value: "luxury", label: "Luxury" },
];

export const CAR_CATEGORY_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All categories" },
  ...CAR_CATEGORY_OPTIONS,
];

export const CAR_TRANSMISSION_OPTIONS: SelectOption[] = [
  { value: "automatic", label: "Automatic" },
  { value: "manual", label: "Manual" },
];

export const CAR_FUEL_TYPE_OPTIONS: SelectOption[] = [
  { value: "petrol", label: "Petrol" },
  { value: "diesel", label: "Diesel" },
  { value: "hybrid", label: "Hybrid" },
  { value: "electric", label: "Electric" },
];

// "suv" -> "SUV": the label shown for a category value.
export function getCategoryLabel(category: string): string {
  for (const option of CAR_CATEGORY_OPTIONS) {
    if (option.value === category) {
      return option.label;
    }
  }
  return category;
}

// "FLX-101 · Toyota Camry", for "pick a car" dropdowns. The first
// option (value "") is the placeholder, e.g. "Choose a car".
export function buildCarChoiceOptions(cars: CarChoice[], placeholder: string): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: placeholder }];
  for (const car of cars) {
    options.push({ value: car.id, label: `${car.plate_number} · ${car.make} ${car.model}` });
  }
  return options;
}

// Insurance cover types. "" = not entered.
export const CAR_INSURANCE_COVER_OPTIONS: SelectOption[] = [
  { value: "", label: "Not entered" },
  { value: "comprehensive", label: "Comprehensive" },
  { value: "third_party_fire_theft", label: "Third party, fire and theft" },
  { value: "third_party_property", label: "Third party property only" },
];

// The label for a cover value, e.g. "Comprehensive".
export function getInsuranceCoverLabel(cover: string): string {
  for (const option of CAR_INSURANCE_COVER_OPTIONS) {
    if (option.value === cover) {
      return option.label;
    }
  }
  return cover;
}

// Australian states and territories a car can be registered in.
export const CAR_REGISTRATION_STATE_OPTIONS: SelectOption[] = [
  { value: "", label: "Not entered" },
  { value: "ACT", label: "ACT" },
  { value: "NSW", label: "NSW" },
  { value: "NT", label: "NT" },
  { value: "QLD", label: "QLD" },
  { value: "SA", label: "SA" },
  { value: "TAS", label: "TAS" },
  { value: "VIC", label: "VIC" },
  { value: "WA", label: "WA" },
];
