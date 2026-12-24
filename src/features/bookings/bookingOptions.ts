// ---------------------------------------------------------------------
// Dropdown options for bookings. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

// What a booking goes through:
//   pending -> confirmed -> active (car picked up) -> completed (returned)
// or it ends as cancelled / no_show.
export const BOOKING_STATUS_OPTIONS: SelectOption[] = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "active", label: "Active (car out)" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_show", label: "No-show" },
];

export const BOOKING_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  ...BOOKING_STATUS_OPTIONS,
];

// Quick filters for the front desk.
export const BOOKING_TIMING_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Any time" },
  { value: "pickup_today", label: "Pickups today" },
  { value: "return_today", label: "Returns today" },
  { value: "overdue", label: "Overdue returns" },
];

// Where the booking came from.
export const BOOKING_SOURCE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Website and desk" },
  { value: "website", label: "Website requests" },
  { value: "desk", label: "Entered at the desk" },
];

// A new booking starts as one of these.
export const NEW_BOOKING_STATUS_OPTIONS: SelectOption[] = [
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending (waiting for something)" },
];
