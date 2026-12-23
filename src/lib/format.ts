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

// Link that opens a point on OpenStreetMap in a new tab.
export function mapLink(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
}
