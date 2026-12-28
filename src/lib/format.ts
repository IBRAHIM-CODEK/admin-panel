// ---------------------------------------------------------------------
// Small helpers for showing values on screen.
// Dates use dayjs: https://day.js.org/docs/en/display/format lists the
// format letters (D = day, MMM = "Dec", YYYY = year, h:mm a = "9:30 pm").
// Moments are shown in the business's time zone (see businessTime.ts).
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { businessToday, toBusinessTime } from "./businessTime";
import { distanceUnit, getRegion, numberLocale } from "./region";

// "2026-12-23T10:30:00Z" -> "23 Dec 2026"
// A plain calendar day like "2027-03-01" (a licence expiry) is shown as is.
export function formatDate(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return dayjs(value).format("D MMM YYYY");
  }
  return toBusinessTime(value).format("D MMM YYYY");
}

// "2026-12-23T10:30:00Z" -> "23 Dec 2026, 9:30 pm"
export function formatDateTime(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  return toBusinessTime(value).format("D MMM YYYY, h:mm a");
}

// "2026-12-23T10:30:00Z" -> "9:30 pm" (just the time)
export function formatTime(value: string): string {
  return toBusinessTime(value).format("h:mm a");
}

// A calendar day from the database, "2026-12-23".
// short: "23 Dec"    long: "Wed 23 Dec 2026"
// dayjs reads "2026-12-23" as that day, not as a moment in a time zone,
// so the day never shifts.
export function formatDay(day: string, style: "short" | "long"): string {
  if (style === "short") {
    return dayjs(day).format("D MMM");
  }
  return dayjs(day).format("ddd D MMM YYYY");
}

// "in_progress" -> "In progress"
export function formatLabel(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  const words = value.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Show "—" for empty values instead of a blank cell.
export function showValue(value: string | number | null): string {
  if (value === null || value === "") {
    return "—";
  }
  return String(value);
}

// Remove characters that have a special meaning in Supabase filters
// (commas, brackets, percent signs) so a search box can't break the query.
export function cleanSearchText(text: string): string {
  const withoutSpecialCharacters = text.replace(/[,()%*\\]/g, " ");
  return withoutSpecialCharacters.trim();
}

// How far OpenStreetMap zooms in (16 shows single streets).
const MAP_ZOOM = 16;

// Link that opens a point on OpenStreetMap in a new tab.
export function mapLink(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${MAP_ZOOM}/${latitude}/${longitude}`;
}

const KM_PER_MILE = 1.609344;

// 42.5 -> "42.5 km/h" (or "26.4 mph" where distances are in miles),
// null -> "—". GPS speeds are always saved in km/h.
export function formatSpeed(speedKmh: number | null): string {
  if (speedKmh === null) {
    return "—";
  }
  if (distanceUnit() === "mi") {
    return `${Math.round((speedKmh / KM_PER_MILE) * 10) / 10} mph`;
  }
  return `${speedKmh} km/h`;
}

// 89 -> "$89.00", in the business's currency. An issued invoice passes
// its own currency, which stays the same if the business changes its.
export function formatMoney(amount: number, currencyCode?: string): string {
  return amount.toLocaleString(numberLocale(), {
    style: "currency",
    currency: currencyCode ?? getRegion().currency_code,
  });
}

// How many days from today until a calendar day like "2027-03-01".
// 0 = today, negative = already passed.
export function daysUntil(day: string): number {
  return dayjs(day).diff(dayjs(businessToday()), "day");
}

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

// 2048 -> "2 KB", 3_500_000 -> "3.3 MB"
export function formatFileSize(bytes: number): string {
  if (bytes < BYTES_PER_KB) {
    return `${bytes} B`;
  }
  if (bytes < BYTES_PER_MB) {
    return `${Math.round(bytes / BYTES_PER_KB)} KB`;
  }
  return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
}
