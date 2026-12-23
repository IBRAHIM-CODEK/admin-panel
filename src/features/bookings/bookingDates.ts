// ---------------------------------------------------------------------
// Date helpers for the booking form.
// The form uses <input type="datetime-local">, whose value looks like
// "2026-12-24T09:00" (the browser's local time, no time zone).
// ---------------------------------------------------------------------
import dayjs from "dayjs";

const HOURS_PER_DAY = 24;

// The database refuses bookings longer than this.
export const MAX_RENTAL_DAYS = 365;

// A date from the database ("2026-12-24T09:00:00+00:00") -> the value a
// datetime-local input needs ("2026-12-24T20:00" in Sydney time).
export function toDateTimeInputValue(databaseValue: string): string {
  return dayjs(databaseValue).format("YYYY-MM-DDTHH:mm");
}

// How many days a rental is charged for. Same rule as the database:
// every started 24 hours counts as a day (25 hours = 2 days), and the
// shortest rental is 1 day.
// Returns null when a date is missing or the return isn't after pickup.
export function countRentalDays(pickupAt: string, returnAt: string): number | null {
  if (pickupAt === "" || returnAt === "") {
    return null;
  }

  const pickup = dayjs(pickupAt);
  const dropOff = dayjs(returnAt);
  if (!pickup.isValid() || !dropOff.isValid()) {
    return null;
  }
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
