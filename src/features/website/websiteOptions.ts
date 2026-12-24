// ---------------------------------------------------------------------
// Labels for what customers do on the website.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const ACTIVITY_KIND_LABELS: Record<string, string> = {
  signed_up: "Signed up",
  linked_account: "Linked their login",
  profile_updated: "Changed their details",
  verification_submitted: "Sent their licence",
  document_uploaded: "Uploaded a file",
  booking_requested: "Asked to book",
  booking_cancelled: "Cancelled a booking",
  complaint_raised: "Raised a complaint",
  question_asked: "Asked a question",
};

export const ACTIVITY_KIND_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Everything" },
  { value: "booking_requested", label: "Booking requests" },
  { value: "booking_cancelled", label: "Cancellations" },
  { value: "signed_up", label: "Sign-ups" },
  { value: "verification_submitted", label: "Licence checks" },
  { value: "complaint_raised", label: "Complaints" },
  { value: "question_asked", label: "Questions" },
  { value: "profile_updated", label: "Detail changes" },
];

export function activityKindLabel(kind: string): string {
  const label = ACTIVITY_KIND_LABELS[kind];
  if (label === undefined) {
    return kind;
  }
  return label;
}

export function signInMethodLabel(method: string): string {
  if (method === "google") {
    return "Google";
  }
  if (method === "email") {
    return "Email and password";
  }
  return "Other";
}
