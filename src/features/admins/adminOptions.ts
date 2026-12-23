// ---------------------------------------------------------------------
// Dropdown options for admins. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

// For the edit form.
export const ADMIN_STATUS_OPTIONS: SelectOption[] = [
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

// For the filter above the table (has an extra "All" choice).
export const ADMIN_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...ADMIN_STATUS_OPTIONS,
];
