// ---------------------------------------------------------------------
// Small helpers for showing values on screen.
// ---------------------------------------------------------------------

// "2026-12-23T10:30:00Z" -> "23 Dec 2026"
export function formatDate(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  const date = new Date(value);
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "2026-12-23T10:30:00Z" -> "23 Dec 2026, 9:30 pm"
export function formatDateTime(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  const date = new Date(value);
  return date.toLocaleString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// A calendar day from the database, "2026-12-23".
// short: "23 Dec"    long: "Wed 23 Dec 2026"
// The parts are read one by one so the day never shifts with time zones.
export function formatDay(day: string, style: "short" | "long"): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  const dayOfMonth = Number(day.slice(8, 10));
  const date = new Date(year, month - 1, dayOfMonth);

  if (style === "short") {
    return date.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
  }
  return date.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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
  const [year, month, dayOfMonth] = day.split("-");
  const target = new Date(Number(year), Number(month) - 1, Number(dayOfMonth));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - today.getTime()) / millisecondsPerDay);
}
