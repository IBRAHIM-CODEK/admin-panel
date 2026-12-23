// ---------------------------------------------------------------------
// Dropdown options for branches.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

// "Open" branches can be picked for cars and bookings; "closed" ones can't.
export const BRANCH_STATUS_OPTIONS: SelectOption[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];
