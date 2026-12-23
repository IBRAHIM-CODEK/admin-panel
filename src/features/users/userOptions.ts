// ---------------------------------------------------------------------
// Dropdown options for users. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

// For the create/edit form.
export const USER_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "banned", label: "Banned" },
];

// For the filter above the table (has an extra "All" choice).
export const USER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...USER_STATUS_OPTIONS,
];

export const VERIFICATION_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Any verification" },
  { value: "unverified", label: "Unverified" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];
