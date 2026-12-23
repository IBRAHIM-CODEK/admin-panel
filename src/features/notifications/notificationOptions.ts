// ---------------------------------------------------------------------
// Dropdown options for notifications. Values must match the database checks.
// ---------------------------------------------------------------------
import type { NotificationRow } from "@/services/notificationsService";
import type { SelectOption } from "@/types/options";

// Who a notification goes to (for the create/edit form).
export const AUDIENCE_OPTIONS: SelectOption[] = [
  { value: "all_users", label: "All users" },
  { value: "admins", label: "Admins" },
  { value: "single_user", label: "One user" },
  { value: "app_versions", label: "App versions" },
];

// Which phones an "App versions" notification goes to. "" = both.
export const APP_PLATFORM_OPTIONS: SelectOption[] = [
  { value: "", label: "iPhone and Android" },
  { value: "ios", label: "iPhone only" },
  { value: "android", label: "Android only" },
];

// Turn a platform value into a label, e.g. "ios" -> "iPhone".
export function platformLabel(platform: string): string {
  if (platform === "ios") {
    return "iPhone";
  }
  if (platform === "android") {
    return "Android";
  }
  return platform;
}

// Compare two versions like 1.2.3 and 1.10.0 number by number, so
// 1.10.0 counts as newer than 1.2.3 (a plain text sort gets that wrong).
// Returns a negative number if a is older, positive if a is newer.
export function compareVersions(a: string, b: string): number {
  const partsA = a.split(".");
  const partsB = b.split(".");
  for (let index = 0; index < 3; index++) {
    const difference = Number(partsA[index]) - Number(partsB[index]);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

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

// Who a notification goes to, in words, for the table and the Send
// pop-up. e.g. "App 1.2.3, 1.3.0 on iPhone" or "Olivia Smith".
export function describeAudience(notification: NotificationRow): string {
  if (notification.audience === "single_user" && notification.user !== null) {
    return notification.user.full_name;
  }

  if (notification.audience === "app_versions" && notification.app_versions !== null) {
    let text = "App " + notification.app_versions.join(", ");
    if (notification.app_platform !== null) {
      text += " on " + platformLabel(notification.app_platform);
    }
    return text;
  }

  return audienceLabel(notification.audience);
}

// Turn an audience value into its label, e.g. "single_user" -> "One user".
export function audienceLabel(audience: string): string {
  for (const option of AUDIENCE_OPTIONS) {
    if (option.value === audience) {
      return option.label;
    }
  }
  return audience;
}
