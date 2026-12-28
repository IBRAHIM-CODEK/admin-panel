// ---------------------------------------------------------------------
// When a car "needs attention": registration or insurance runs out
// soon (or has), or its next service is due.
// Keep these numbers in step with the database
// (private.expiry_warning_days and cars.service_due_by_km in
// 20261225000100_car_insurance_and_expiry_alerts.sql), which uses them
// to send reminders to the bell.
// ---------------------------------------------------------------------
import { addDays, businessToday } from "@/lib/businessTime";
import type { Car } from "@/types/database";
import type { SelectOption } from "@/types/options";

// Warn this many days before registration or insurance runs out.
export const EXPIRY_WARNING_DAYS = 30;
// Warn this many days before a service date.
export const SERVICE_WARNING_DAYS = 14;
// (Due by odometer, 1000 km or miles before, is worked out by the database:
// the car's service_due_by_km column.)

// The "Needs attention" filter on the All cars page.
export const CAR_ATTENTION_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Any expiry" },
  { value: "attention", label: "Needs attention" },
];

// "2027-01-23": the last day that counts as "expires soon".
export function getExpiryWarningDay(): string {
  return addDays(businessToday(), EXPIRY_WARNING_DAYS);
}

export function getServiceWarningDay(): string {
  return addDays(businessToday(), SERVICE_WARNING_DAYS);
}

// True when the next service is due soon, by date or by odometer.
export function isServiceDueSoon(car: Car): boolean {
  if (car.next_service_due_date !== null && car.next_service_due_date <= getServiceWarningDay()) {
    return true;
  }
  return car.service_due_by_km;
}
