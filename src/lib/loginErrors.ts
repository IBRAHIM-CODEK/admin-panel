// ---------------------------------------------------------------------
// Why a login was refused, as a short code the Login page turns into a
// message. Codes (not text) go in the address, so nobody can make the
// Login page show their own text with a crafted link.
// ---------------------------------------------------------------------

import { addressWhenAppOpened } from "@/lib/supabaseClient";

export type LoginErrorCode = "not_invited" | "google_failed";

// The message the Login page shows for each code.
export const LOGIN_ERROR_MESSAGES: Record<LoginErrorCode, string> = {
  not_invited: "This account hasn't been added as an admin. Ask the super admin to add you.",
  google_failed: "Google login didn't work. Please try again.",
};

// After "Login with Google", Supabase sends the browser back to the app.
// If it refused the login, the reason is in the address, after ? or #.
// Sign-ups are turned off, so an email the super admin never added gets
// "signup_disabled". Returns "" when the address has no error.
export function getLoginErrorFromAddress(address: string): LoginErrorCode | "" {
  const url = new URL(address);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  const placesToLook = [url.searchParams, hashParams];

  for (const params of placesToLook) {
    const code = params.get("error_code");
    const description = params.get("error_description") ?? "";
    if (code === "signup_disabled" || description.includes("Signups not allowed")) {
      return "not_invited";
    }
    if (params.get("error") !== null) {
      return "google_failed";
    }
  }
  return "";
}

// Turn the ?error= value of the Login page back into a known code.
export function readLoginErrorCode(value: unknown): LoginErrorCode | undefined {
  if (value === "not_invited" || value === "google_failed") {
    return value;
  }
  return undefined;
}

// True once takeLoginErrorFromAppAddress() has run.
let hasCheckedAppAddress = false;

// The login error in the address the app was opened with, the FIRST time
// this is called. Every later call returns "", so after logging out the
// Login page doesn't show an old error again.
export function takeLoginErrorFromAppAddress(): LoginErrorCode | "" {
  if (hasCheckedAppAddress) {
    return "";
  }
  hasCheckedAppAddress = true;
  return getLoginErrorFromAddress(addressWhenAppOpened);
}
