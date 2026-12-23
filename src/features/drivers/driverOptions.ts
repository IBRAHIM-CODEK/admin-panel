// ---------------------------------------------------------------------
// Dropdown options for drivers. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

// For the create/edit form.
export const DRIVER_STATUS_OPTIONS: SelectOption[] = [
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
];

// For the filter above the table (has an extra "All" choice).
export const DRIVER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...DRIVER_STATUS_OPTIONS,
];

// True when a licence expiry date ("2026-12-31") is before today.
export function isLicenceExpired(licenseExpiry: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return licenseExpiry < today;
}
