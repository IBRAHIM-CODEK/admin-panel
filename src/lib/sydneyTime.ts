// ---------------------------------------------------------------------
// The business runs on Sydney time. Reports count a "day" as a Sydney
// day, whatever time zone the admin's computer is in.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

export const BUSINESS_TIME_ZONE = "Australia/Sydney";

// Today's date in Sydney, e.g. "2026-12-24".
export function sydneyToday(): string {
  return dayjs().tz(BUSINESS_TIME_ZONE).format("YYYY-MM-DD");
}

// The first moment of a Sydney day, as an ISO time for the database,
// e.g. "2026-12-01" -> "2026-11-30T13:00:00.000Z".
export function sydneyDayStart(day: string): string {
  return dayjs.tz(day, BUSINESS_TIME_ZONE).toISOString();
}
