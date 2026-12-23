// ---------------------------------------------------------------------
// Dropdown options for maintenance. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const MAINTENANCE_KIND_OPTIONS: SelectOption[] = [
  { value: "service", label: "Service" },
  { value: "repair", label: "Repair" },
  { value: "inspection", label: "Inspection" },
  { value: "tyres", label: "Tyres" },
  { value: "cleaning", label: "Cleaning" },
];

// Starting the work puts the car in "maintenance" (it can't be rented);
// finishing it makes the car "available" again.
export const MAINTENANCE_STATUS_OPTIONS: SelectOption[] = [
  { value: "scheduled", label: "Scheduled" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const MAINTENANCE_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "open", label: "To do (scheduled or in progress)" },
  { value: "all", label: "All statuses" },
  ...MAINTENANCE_STATUS_OPTIONS,
];
