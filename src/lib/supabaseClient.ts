// ---------------------------------------------------------------------
// The one Supabase client the whole app uses.
// It only ever has the publishable (anon) key. The database's Row Level
// Security decides what each signed-in admin may read and change.
// ---------------------------------------------------------------------
import { createClient } from "@supabase/supabase-js";
import { fetchAndCount } from "@/lib/runningRequests";

// The address the app was opened with. It is saved here, before the
// Supabase client below reads (and tidies) it, because after "Login with
// Google" a refused login comes back as an error in this address.
// src/lib/loginErrors.ts reads it.
export const addressWhenAppOpened = window.location.href;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Without these two the app can't start: say so plainly in the browser
// console, instead of a confusing "undefined is not a valid URL".
if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing. Copy .env.example to .env.local, fill in both values, then restart the dev server.",
  );
}

// fetchAndCount lets the loading bar at the top know a request is running.
export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: fetchAndCount },
});
