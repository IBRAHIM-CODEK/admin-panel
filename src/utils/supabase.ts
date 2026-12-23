import { createClient } from "@supabase/supabase-js";
import { trackedFetch } from "@/lib/requestTracker";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// trackedFetch counts running requests for the loading bar at the top.
export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: trackedFetch },
});
