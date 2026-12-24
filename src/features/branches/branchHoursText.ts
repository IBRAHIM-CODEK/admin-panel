// ---------------------------------------------------------------------
// Words for branch opening hours.
// ---------------------------------------------------------------------
import type { BranchHours } from "@/types/database";

// Index 1 = Monday ... 7 = Sunday (index 0 is unused).
export const WEEKDAY_NAMES = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// "08:00:00" -> "08:00"
export function shortTime(time: string): string {
  return time.slice(0, 5);
}

// "07:00 – 19:00" or "Closed".
export function describeDayHours(day: BranchHours | undefined): string {
  if (day === undefined || day.opens_at === null || day.closes_at === null) {
    return "Closed";
  }
  return `${shortTime(day.opens_at)} – ${shortTime(day.closes_at)}`;
}
