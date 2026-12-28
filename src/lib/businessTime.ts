// ---------------------------------------------------------------------
// Dates and times at the business. Every time in the panel is shown and
// typed in the business's time zone (set on the Pricing page), whatever
// time zone the admin's computer is in: a pickup at 10:00 means 10:00
// at the branch.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { getRegion } from "./region";

dayjs.extend(utc);
dayjs.extend(timezone);

const DAY_FORMAT = "YYYY-MM-DD";
// The value an <input type="datetime-local"> uses.
const DATE_TIME_INPUT_FORMAT = "YYYY-MM-DDTHH:mm";

// A moment from the database, as a dayjs date in the business's time.
export function toBusinessTime(moment: string): dayjs.Dayjs {
  return dayjs(moment).tz(getRegion().time_zone);
}

// Today's date at the business, e.g. "2026-12-24".
export function businessToday(): string {
  return dayjs().tz(getRegion().time_zone).format(DAY_FORMAT);
}

// "2026-12-24" moved by some days: ("2026-12-24", 1) -> "2026-12-25".
export function addDays(day: string, days: number): string {
  return dayjs(day).add(days, "day").format(DAY_FORMAT);
}

// The first moment of a day at the business, as an ISO time for the
// database, e.g. in Sydney "2026-12-01" -> "2026-11-30T13:00:00.000Z".
export function businessDayStart(day: string): string {
  return dayjs.tz(day, getRegion().time_zone).toISOString();
}

// Midnight at the start of today and of tomorrow, as ISO text.
export function getTodayRange(): { startOfToday: string; startOfTomorrow: string } {
  const today = businessToday();
  return {
    startOfToday: businessDayStart(today),
    startOfTomorrow: businessDayStart(addDays(today, 1)),
  };
}

// Today's weekday at the business: 1 = Monday ... 7 = Sunday, like the
// database. (dayjs counts Sunday as 0.)
export function businessWeekday(): number {
  return dayjs(businessToday()).day() || 7;
}

// A date from the database -> what a datetime-local input needs,
// "2026-12-24T20:00".
export function toDateTimeInputValue(databaseValue: string): string {
  return toBusinessTime(databaseValue).format(DATE_TIME_INPUT_FORMAT);
}

// What a datetime-local input holds -> ISO text for the database.
export function fromDateTimeInputValue(inputValue: string): string {
  return dayjs.tz(inputValue, getRegion().time_zone).toISOString();
}
