// ---------------------------------------------------------------------
// Status filter for the Car locations page.
// ---------------------------------------------------------------------
import { CAR_STATUS_OPTIONS } from "@/features/cars/carOptions";
import type { SelectOption } from "@/types/options";

// Same statuses as the All cars filter, but the "all" choice reads "All cars".
export const CAR_LOCATION_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All cars" },
  ...CAR_STATUS_OPTIONS,
];
