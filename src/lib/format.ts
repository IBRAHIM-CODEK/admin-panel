// ---------------------------------------------------------------------
// Small helpers for showing values on screen.
// Dates use dayjs: https://day.js.org/docs/en/display/format lists the
// format letters (D = day, MMM = "Dec", YYYY = year, h:mm a = "9:30 pm").
// ---------------------------------------------------------------------
import dayjs from "dayjs";

// "2026-12-23T10:30:00Z" -> "23 Dec 2026"
export function formatDate(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  return dayjs(value).format("D MMM YYYY");
}

// "2026-12-23T10:30:00Z" -> "23 Dec 2026, 9:30 pm"
export function formatDateTime(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  return dayjs(value).format("D MMM YYYY, h:mm a");
}

// "2026-12-23T10:30:00Z" -> "9:30 pm" (just the time)
export function formatTime(value: string): string {
  return dayjs(value).format("h:mm a");
}

// A calendar day from the database, "2026-12-23".
// short: "23 Dec"    long: "Wed 23 Dec 2026"
// dayjs reads "2026-12-23" as that day in the admin's own time zone,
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

// 42.5 -> "42.5 km/h", null -> "—"
export function formatSpeed(speedKmh: number | null): string {
  if (speedKmh === null) {
    return "—";
  }
  return `${speedKmh} km/h`;
}

// 89 -> "$89.00"
export function formatMoney(amount: number): string {
  return amount.toLocaleString("en-AU", { style: "currency", currency: "AUD" });
}

// How many days from today until a calendar day like "2027-03-01".
// 0 = today, negative = already passed.
export function daysUntil(day: string): number {
  return dayjs(day).diff(dayjs().startOf("day"), "day");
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
