// ---------------------------------------------------------------------
// Helpers for "Forgot your password?".
//
// The link in the email goes to Supabase first, which sends the browser
// back to this app with the answer in the address, after the #:
//   it worked       -> a session, with type=recovery
//   it didn't work  -> error_code=otp_expired (too old, or already used)
// ---------------------------------------------------------------------
import type { AuthError } from "@supabase/supabase-js";
import { addressWhenAppOpened, supabase } from "@/lib/supabaseClient";

// What the address the app was opened with says about a reset link.
export type ResetLinkResult = "none" | "valid" | "expired";

export function getResetLinkResult(address: string): ResetLinkResult {
  const hashParams = new URLSearchParams(new URL(address).hash.replace(/^#/, ""));
  if (hashParams.get("error_code") === "otp_expired") {
    return "expired";
  }
  if (hashParams.get("type") === "recovery" && hashParams.has("access_token")) {
    return "valid";
  }
  return "none";
}

// True once takeResetLinkFromAppAddress() has run.
let hasCheckedAppAddress = false;

// The same for the address this app was opened with, the FIRST time it
// is called. Later calls return "none", so an old link doesn't send
// someone to the NewPassword page again.
export function takeResetLinkFromAppAddress(): ResetLinkResult {
  if (hasCheckedAppAddress) {
    return "none";
  }
  hasCheckedAppAddress = true;
  return getResetLinkResult(addressWhenAppOpened);
}

// Supabase's error in words an admin can act on.
export function getPasswordErrorMessage(error: AuthError): string {
  if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
    return "Too many tries. Wait a few minutes, then ask for the link again.";
  }
  if (error.code === "same_password") {
    return "That is your current password. Choose a different one.";
  }
  if (error.code === "session_not_found" || error.name === "AuthSessionMissingError") {
    return "This link has expired. Go back to login and ask for a new one.";
  }
  return error.message;
}

// Did this person sign in with an emailed link? Supabase notes in the
// session how they signed in: "otp" for a link, "password" or "oauth"
// otherwise. It stays true when the page is reloaded.
export async function signedInWithEmailLink(): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  for (const entry of data?.claims.amr ?? []) {
    const method = typeof entry === "string" ? entry : entry.method;
    if (method === "otp" || method === "recovery") {
      return true;
    }
  }
  return false;
}
