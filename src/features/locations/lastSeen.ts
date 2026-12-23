// ---------------------------------------------------------------------
// Helpers for "how long ago was this GPS point recorded?"
// ---------------------------------------------------------------------

// A car or driver with no GPS point for this many minutes counts as offline.
export const OFFLINE_AFTER_MINUTES = 15;

// Minutes between the given time and now (rounded down).
export function minutesSince(dateText: string): number {
  const recordedAt = new Date(dateText).getTime();
  const now = Date.now();
  return Math.floor((now - recordedAt) / 60000);
}

// "Just now", "5 min ago", "3 h ago", "2 days ago"
export function describeLastSeen(dateText: string): string {
  const minutes = minutesSince(dateText);

  if (minutes < 1) {
    return "Just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }

  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "1 day ago";
  }
  return `${days} days ago`;
}

// "live" when the point is recent, "offline" when it is old.
export function getSignalStatus(dateText: string): string {
  if (minutesSince(dateText) <= OFFLINE_AFTER_MINUTES) {
    return "live";
  }
  return "offline";
}
