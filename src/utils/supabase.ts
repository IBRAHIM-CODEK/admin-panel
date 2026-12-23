import { createClient } from "@supabase/supabase-js";
import { trackedFetch } from "@/lib/requestTracker";

// The address the app was opened with, saved before the Supabase client
// reads (and may tidy) it. After "Login with Google", Supabase sends the
// browser back here, with an error in the address if it refused the
// login. See getLoginErrorFromAddress() in src/lib/loginErrors.ts.
export const startAddress = window.location.href;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// trackedFetch counts running requests for the loading bar at the top.
export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: trackedFetch },
});
