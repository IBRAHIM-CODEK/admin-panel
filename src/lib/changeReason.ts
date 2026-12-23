// ---------------------------------------------------------------------
// Every update and delete an admin makes needs a reason. The app asks
// for it (ReasonDialog, ConfirmDialog, ChangeReasonField) and sends it
// with the request in a header; the database saves it in the audit log
// next to the change, and refuses the change if it is missing.
//
// In a service function:
//   await supabase
//     .from("cars")
//     .update(row)
//     .eq("id", carId)
//     .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
// ---------------------------------------------------------------------
import * as Yup from "yup";

export const CHANGE_REASON_HEADER = "x-change-reason";

export const MIN_REASON_LENGTH = 3;
export const MAX_REASON_LENGTH = 500;

// Headers can only carry plain ASCII letters, so the reason is sent as
// base64 of its UTF-8 bytes (the database turns it back into text).
export function encodeChangeReason(reason: string): string {
  const bytes = new TextEncoder().encode(reason.trim());
  let binaryText = "";
  for (const byte of bytes) {
    binaryText += String.fromCharCode(byte);
  }
  return btoa(binaryText);
}

// Is this reason long enough to send?
export function isReasonValid(reason: string): boolean {
  const length = reason.trim().length;
  return length >= MIN_REASON_LENGTH && length <= MAX_REASON_LENGTH;
}

// Yup rule for a "reason" field in an edit form.
export const changeReasonRule = Yup.string()
  .trim()
  .min(MIN_REASON_LENGTH, `Use at least ${MIN_REASON_LENGTH} characters`)
  .max(MAX_REASON_LENGTH, `Use ${MAX_REASON_LENGTH} characters or fewer`)
  .required("Say why you are making this change");
