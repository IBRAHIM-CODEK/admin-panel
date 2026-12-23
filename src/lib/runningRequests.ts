// ---------------------------------------------------------------------
// Counts how many requests to Supabase are running right now, so the
// loading bar at the top of the window can show while anything loads.
//
// How it fits together:
//   1. src/lib/supabaseClient.ts tells Supabase to send every request
//      through fetchAndCount() instead of the browser's fetch().
//   2. fetchAndCount() adds 1 to the count when a request starts and
//      takes 1 away when it ends, and tells every listener.
//   3. GlobalLoadingBar listens, and shows itself while the count is > 0.
// ---------------------------------------------------------------------

// A function that wants to hear the new count every time it changes.
type CountListener = (runningRequestCount: number) => void;

let runningRequestCount = 0;
const countListeners: CountListener[] = [];

function tellListeners() {
  for (const listener of countListeners) {
    listener(runningRequestCount);
  }
}

export function listenToRunningRequests(listener: CountListener) {
  countListeners.push(listener);
}

export function stopListeningToRunningRequests(listener: CountListener) {
  const position = countListeners.indexOf(listener);
  if (position !== -1) {
    countListeners.splice(position, 1);
  }
}

// Works exactly like the browser's fetch(), but keeps the count up to date.
export async function fetchAndCount(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  runningRequestCount = runningRequestCount + 1;
  tellListeners();
  try {
    return await fetch(input, init);
  } finally {
    runningRequestCount = runningRequestCount - 1;
    tellListeners();
  }
}
