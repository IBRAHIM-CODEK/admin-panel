// ---------------------------------------------------------------------
// Dropdown options for complaints. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

// For the update form.
export const COMPLAINT_STATUS_OPTIONS: SelectOption[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export const COMPLAINT_PRIORITY_OPTIONS: SelectOption[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

// For the filters above the table (each has an extra "All" choice).
export const COMPLAINT_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...COMPLAINT_STATUS_OPTIONS,
];

export const COMPLAINT_PRIORITY_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All priorities" },
  ...COMPLAINT_PRIORITY_OPTIONS,
];

// The "Assigned to" filter on the complaints page.
export const COMPLAINT_ASSIGNED_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Assigned to anyone" },
  { value: "me", label: "Assigned to me" },
  { value: "nobody", label: "Not assigned" },
];
