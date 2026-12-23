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

export const DOCUMENT_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All documents" },
  { value: "national_id", label: "National ID" },
  { value: "passport", label: "Passport" },
  { value: "driving_license", label: "Driving licence" },
];
