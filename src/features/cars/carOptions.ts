// ---------------------------------------------------------------------
// Dropdown options for cars. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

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
