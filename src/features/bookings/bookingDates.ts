// ---------------------------------------------------------------------
// Date helpers for the booking form.
// The form uses <input type="datetime-local">, whose value looks like
// "2026-12-24T09:00": a time at the business (see lib/businessTime.ts).
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { fromDateTimeInputValue } from "@/lib/businessTime";

const HOURS_PER_DAY = 24;

// The database refuses bookings longer than this.
export const MAX_RENTAL_DAYS = 365;

// How many days a rental is charged for. Same rule as the database:
// every started 24 hours counts as a day (25 hours = 2 days), and the
// shortest rental is 1 day.
// Returns null when a date is missing or the return isn't after pickup.
export function countRentalDays(pickupAt: string, returnAt: string): number | null {
  if (pickupAt === "" || returnAt === "") {
    return null;
  }

  if (!dayjs(pickupAt).isValid() || !dayjs(returnAt).isValid()) {
    return null;
  }
  // As real moments, so a rental over a clock change counts the hours
  // that really passed, like the database does.
  const pickup = dayjs(fromDateTimeInputValue(pickupAt));
  const dropOff = dayjs(fromDateTimeInputValue(returnAt));
  if (!dropOff.isAfter(pickup)) {
    return null;
  }

  // true = keep the fraction, e.g. 25.5 hours.
  const hours = dropOff.diff(pickup, "hour", true);
  const days = Math.ceil(hours / HOURS_PER_DAY);
  if (days < 1) {
    return 1;
  }
  return days;
}
