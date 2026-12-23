// ---------------------------------------------------------------------
// Dropdown options for car queries. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

// For the answer form.
export const CAR_QUERY_STATUS_OPTIONS: SelectOption[] = [
  { value: "open", label: "Open" },
  { value: "answered", label: "Answered" },
  { value: "closed", label: "Closed" },
];

// For the filter above the table (has an extra "All" choice).
export const CAR_QUERY_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...CAR_QUERY_STATUS_OPTIONS,
];
