// ---------------------------------------------------------------------
// Dropdown options for notifications. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/components/shared/FilterSelect";

// Who a notification goes to (for the create/edit form).
export const AUDIENCE_OPTIONS: SelectOption[] = [
  { value: "all_users", label: "All users" },
  { value: "all_drivers", label: "All drivers" },
  { value: "admins", label: "Admins" },
  { value: "single_user", label: "One user" },
  { value: "single_driver", label: "One driver" },
];

// For the filters above the table (with an extra "All" choice).
export const AUDIENCE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Any audience" },
  ...AUDIENCE_OPTIONS,
];

export const NOTIFICATION_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
];

// Turn an audience value into the label shown in the table.
export function audienceLabel(audience: string): string {
  for (const option of AUDIENCE_OPTIONS) {
    if (option.value === audience) {
      return option.label;
    }
  }
  return audience;
}
