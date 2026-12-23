// ---------------------------------------------------------------------
// Status filters for the Locations pages.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

export const CAR_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All cars" },
  { value: "available", label: "Available" },
  { value: "in_use", label: "In use" },
  { value: "maintenance", label: "Maintenance" },
  { value: "inactive", label: "Inactive" },
];

export const DRIVER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All drivers" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
];
