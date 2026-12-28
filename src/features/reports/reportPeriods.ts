// ---------------------------------------------------------------------
// The periods you can pick on the Reports and Analytics pages, and the
// dates each one covers. Dates are "YYYY-MM-DD", both days included,
// in the business's time. The financial year starts in the month set on
// the Pricing page.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { businessToday } from "@/lib/businessTime";
import { getRegion } from "@/lib/region";
import type { PeriodSize } from "@/services/reportsService";
import type { SelectOption } from "@/types/options";

export type PeriodPreset =
  | "last_30_days"
  | "last_90_days"
  | "this_month"
  | "last_month"
  | "this_financial_year"
  | "last_financial_year"
  | "last_12_months"
  | "custom";

export const PERIOD_PRESET_OPTIONS: SelectOption[] = [
  { value: "last_30_days", label: "Last 30 days" },
  { value: "last_90_days", label: "Last 90 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_financial_year", label: "This financial year" },
  { value: "last_financial_year", label: "Last financial year" },
  { value: "last_12_months", label: "Last 12 months" },
  { value: "custom", label: "Pick dates" },
];

export interface ReportPeriod {
  preset: PeriodPreset;
  from: string;
  to: string;
}

const DATE_FORMAT = "YYYY-MM-DD";

// The first day of the financial year that today is in.
function financialYearStart(today: dayjs.Dayjs): dayjs.Dayjs {
  // dayjs counts January as 0, the setting counts it as 1.
  const start = today.startOf("month").month(getRegion().financial_year_start_month - 1);
  // Before that month we're still in the year that started last year.
  if (start.isAfter(today)) {
    return start.subtract(1, "year");
  }
  return start;
}

// The dates a preset covers, counted from today (at the business).
// "custom" keeps the dates it is given.
export function getPresetDates(preset: PeriodPreset, current: ReportPeriod): ReportPeriod {
  const today = dayjs(businessToday());
  let from = today;
  let to = today;

  if (preset === "last_30_days") {
    from = today.subtract(29, "day");
  } else if (preset === "last_90_days") {
    from = today.subtract(89, "day");
  } else if (preset === "this_month") {
    from = today.startOf("month");
  } else if (preset === "last_month") {
    const lastMonth = today.subtract(1, "month");
    from = lastMonth.startOf("month");
    to = lastMonth.endOf("month");
  } else if (preset === "this_financial_year") {
    from = financialYearStart(today);
  } else if (preset === "last_financial_year") {
    const thisYearStart = financialYearStart(today);
    from = thisYearStart.subtract(1, "year");
    to = thisYearStart.subtract(1, "day");
  } else if (preset === "last_12_months") {
    from = today.subtract(12, "month").add(1, "day");
  } else {
    return { preset: "custom", from: current.from, to: current.to };
  }

  return { preset: preset, from: from.format(DATE_FORMAT), to: to.format(DATE_FORMAT) };
}

// How many days a period covers (both days counted).
export function countDays(period: { from: string; to: string }): number {
  return dayjs(period.to).diff(dayjs(period.from), "day") + 1;
}

// The period of the same length just before this one, to compare with.
// e.g. 1-30 Nov -> 2-31 Oct.
export function getPreviousPeriod(period: { from: string; to: string }): {
  from: string;
  to: string;
} {
  const days = countDays(period);
  const previousTo = dayjs(period.from).subtract(1, "day");
  const previousFrom = previousTo.subtract(days - 1, "day");
  return { from: previousFrom.format(DATE_FORMAT), to: previousTo.format(DATE_FORMAT) };
}

// Short periods are shown per day, longer ones per week or month, so a
// chart never has hundreds of thin bars.
export function choosePeriodSize(period: { from: string; to: string }): PeriodSize {
  const days = countDays(period);
  if (days <= 62) {
    return "day";
  }
  if (days <= 190) {
    return "week";
  }
  return "month";
}

// What's wrong with the picked dates, or "" when they're fine. The
// database checks the same rules.
export function checkPeriod(period: { from: string; to: string }): string {
  if (period.from === "" || period.to === "") {
    return "Pick a start and an end date.";
  }
  if (dayjs(period.to).isBefore(dayjs(period.from))) {
    return "The end date is before the start date.";
  }
  if (countDays(period) > 366 * 3) {
    return "Pick 3 years or less.";
  }
  return "";
}

// "1 Nov 2026 – 30 Nov 2026" for headings and file contents.
export function describePeriod(period: { from: string; to: string }): string {
  return `${dayjs(period.from).format("D MMM YYYY")} – ${dayjs(period.to).format("D MMM YYYY")}`;
}

// A file name (without .csv or .xlsx) with the dates in it,
// e.g. "flux-bookings-2026-11-01-to-2026-11-30".
export function makeFileName(what: string, period: { from: string; to: string }): string {
  return `flux-${what}-${period.from}-to-${period.to}`;
}
