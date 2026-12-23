// ---------------------------------------------------------------------
// Dropdown options and helpers for the Temporary access page.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import type { TemporaryAccessRow } from "@/services/temporaryAccessService";
import type { SelectOption } from "@/types/options";

export const TEMPORARY_ACCESS_FILTER_OPTIONS: SelectOption[] = [
  { value: "current", label: "Running now" },
  { value: "all", label: "All, including ended" },
];

// How long the access lasts. Values are hours; 30 days is the most the
// database allows.
export const DURATION_OPTIONS: SelectOption[] = [
  { value: "1", label: "1 hour" },
  { value: "4", label: "4 hours" },
  { value: "8", label: "8 hours (a shift)" },
  { value: "24", label: "1 day" },
  { value: "72", label: "3 days" },
  { value: "168", label: "1 week" },
  { value: "336", label: "2 weeks" },
  { value: "720", label: "30 days" },
];

// "active", "taken_back" or "ended" — shown with <StatusBadge>.
export function getTemporaryAccessStatus(row: TemporaryAccessRow): string {
  if (row.revoked_at !== null) {
    return "taken_back";
  }
  if (!dayjs(row.ends_at).isAfter(dayjs())) {
    return "ended";
  }
  return "active";
}
