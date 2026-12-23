// ---------------------------------------------------------------------
// Counts how many requests to Supabase are running right now.
//
// The Supabase client sends every request through trackedFetch (see
// src/utils/supabase.ts). The loading bar at the top of the page reads
// the count, so it shows whenever something is loading or saving.
// ---------------------------------------------------------------------

let activeRequests = 0;

// Functions to call whenever the count changes (the loading bar).
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

// Start listening for changes. Returns a function that stops listening.
export function subscribeToRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveRequestCount(): number {
  return activeRequests;
}

// Works exactly like the browser's fetch, but keeps the count up to date.
export async function trackedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  activeRequests = activeRequests + 1;
  notifyListeners();
  try {
    return await fetch(input, init);
  } finally {
    activeRequests = activeRequests - 1;
    notifyListeners();
  }
}
