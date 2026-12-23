// ---------------------------------------------------------------------
// Date helpers for the booking form.
// The form uses <input type="datetime-local">, whose value looks like
// "2026-12-24T09:00" (the browser's local time, no time zone).
// ---------------------------------------------------------------------

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const HOURS_PER_DAY = 24;

// The database refuses bookings longer than this.
export const MAX_RENTAL_DAYS = 365;

// 7 -> "07", so months, days and hours always have two digits.
function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

// A date from the database ("2026-12-24T09:00:00+00:00") -> the value a
// datetime-local input needs ("2026-12-24T20:00" in Sydney time).
export function toDateTimeInputValue(databaseValue: string): string {
  const date = new Date(databaseValue);
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  const time = `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  return `${day}T${time}`;
}

// How many days a rental is charged for. Same rule as the database:
// every started 24 hours counts as a day (25 hours = 2 days), and the
// shortest rental is 1 day.
// Returns null when a date is missing or the return isn't after pickup.
export function countRentalDays(pickupAt: string, returnAt: string): number | null {
  if (pickupAt === "" || returnAt === "") {
    return null;
  }

  const pickupTime = new Date(pickupAt).getTime();
  const returnTime = new Date(returnAt).getTime();
  if (Number.isNaN(pickupTime) || Number.isNaN(returnTime)) {
    return null;
  }
  if (returnTime <= pickupTime) {
    return null;
  }

  const hours = (returnTime - pickupTime) / MILLISECONDS_PER_HOUR;
  const days = Math.ceil(hours / HOURS_PER_DAY);
  if (days < 1) {
    return 1;
  }
  return days;
}
