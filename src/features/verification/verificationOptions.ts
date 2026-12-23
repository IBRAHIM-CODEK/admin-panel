// ---------------------------------------------------------------------
// Dropdown options for the Verification page.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const VERIFICATION_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

// The documents a customer can send (for the "Add request" form).
export const DOCUMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: "driving_license", label: "Driving licence" },
  { value: "passport", label: "Passport" },
  { value: "national_id", label: "National ID" },
];

export const DOCUMENT_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All documents" },
  ...DOCUMENT_TYPE_OPTIONS,
];
