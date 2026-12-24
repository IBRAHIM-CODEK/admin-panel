// ---------------------------------------------------------------------
// Choices and wording for traffic fines.
// ---------------------------------------------------------------------
import type { FineOffenceType, FineStatus } from "@/types/database";
import type { SelectOption } from "@/types/options";

export const FINE_OFFENCE_OPTIONS: SelectOption[] = [
  { value: "speeding", label: "Speeding" },
  { value: "red_light", label: "Red light" },
  { value: "parking", label: "Parking" },
  { value: "toll", label: "Toll" },
  { value: "mobile_phone", label: "Mobile phone" },
  { value: "other", label: "Other" },
];

export function getOffenceLabel(offence: FineOffenceType): string {
  const option = FINE_OFFENCE_OPTIONS.find((item) => item.value === offence);
  if (option === undefined) {
    return offence;
  }
  return option.label;
}

export const FINE_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "open", label: "Needs action" },
  { value: "all", label: "All fines" },
  { value: "received", label: "Received" },
  { value: "disputed", label: "Disputed" },
  { value: "nominated", label: "Driver nominated" },
  { value: "charged", label: "Charged to customer" },
  { value: "paid_by_business", label: "Paid by us" },
  { value: "cancelled", label: "Cancelled" },
];

// The statuses an admin can pick by hand. "Charged" only comes from the
// "Charge to customer" button, which also adds the booking charge.
export const FINE_STATUS_OPTIONS: SelectOption[] = [
  { value: "received", label: "Received (needs action)" },
  { value: "nominated", label: "Driver nominated (they pay the issuer)" },
  { value: "paid_by_business", label: "Paid by us" },
  { value: "disputed", label: "Disputed with the issuer" },
  { value: "cancelled", label: "Cancelled (withdrawn or entered by mistake)" },
];

// Can this fine still be charged to the customer?
export function canChargeFine(status: FineStatus, bookingId: string | null): boolean {
  return bookingId !== null && (status === "received" || status === "disputed");
}
