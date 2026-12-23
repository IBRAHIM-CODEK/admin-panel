// ---------------------------------------------------------------------
// Text helpers for GPS points, used on the car and driver detail pages.
// ---------------------------------------------------------------------

// 42.5 -> "42.5 km/h", null -> "—"
export function formatSpeed(speedKmh: number | null): string {
  if (speedKmh === null) {
    return "—";
  }
  return `${speedKmh} km/h`;
}
