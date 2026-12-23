// ---------------------------------------------------------------------
// Status filter for the Car locations page.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

export const CAR_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All cars" },
  { value: "available", label: "Available" },
  { value: "in_use", label: "In use" },
  { value: "maintenance", label: "Maintenance" },
  { value: "inactive", label: "Inactive" },
];
