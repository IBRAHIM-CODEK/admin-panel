// ---------------------------------------------------------------------
// The booking form's checks (Yup) and starting values.
// The checks follow the database rules, so mistakes show before saving.
// Editing a booking also asks for a reason (kept in the logs); making a
// new one does not.
// ---------------------------------------------------------------------
import * as Yup from "yup";
import { changeReasonRule } from "@/lib/changeReason";
import type { BookingInput, BookingRow } from "@/services/bookingsService";
import { toDateTimeInputValue } from "@/lib/businessTime";
import { countRentalDays, MAX_RENTAL_DAYS } from "./bookingDates";

// Everything the form holds: the booking's values plus the reason for
// the change. The reason is sent separately, never saved as a column.
export interface BookingFormValues extends BookingInput {
  reason: string;
}

// Same limits as the database constraints on bookings.
const MAX_DEPOSIT = 1_000_000_000;
const MAX_NOTES_LENGTH = 2000;

// The other form values, as Yup sees them. Formik turns empty boxes
// into undefined before checking.
interface DateValues {
  pickup_at?: string;
}

function isReturnAfterPickup(returnAt: string | undefined, context: Yup.TestContext): boolean {
  const values = context.parent as DateValues;
  // A missing date is reported by its own "required" rule.
  if (returnAt === undefined || values.pickup_at === undefined) {
    return true;
  }
  return countRentalDays(values.pickup_at, returnAt) !== null;
}

function isRentalShortEnough(returnAt: string | undefined, context: Yup.TestContext): boolean {
  const values = context.parent as DateValues;
  if (returnAt === undefined || values.pickup_at === undefined) {
    return true;
  }
  const days = countRentalDays(values.pickup_at, returnAt);
  return days === null || days <= MAX_RENTAL_DAYS;
}

// Money boxes are optional; when filled they must be 0 or more.
function isEmptyOrNotNegative(value: string | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  const amount = Number(value);
  return !Number.isNaN(amount) && amount >= 0;
}

function isDepositInRange(value: string | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  return Number(value) <= MAX_DEPOSIT;
}

export const bookingSchema = Yup.object({
  user_id: Yup.string().required("Choose a customer"),
  car_id: Yup.string().required("Choose a car"),
  pickup_branch_id: Yup.string().required("Choose a pickup branch"),
  return_branch_id: Yup.string().required("Choose a return branch"),
  pickup_at: Yup.string().required("Enter the pickup date and time"),
  return_at: Yup.string()
    .required("Enter the return date and time")
    .test("after-pickup", "The return must be after the pickup", isReturnAfterPickup)
    .test("not-too-long", `A booking can be at most ${MAX_RENTAL_DAYS} days`, isRentalShortEnough),
  status: Yup.string().required(),
  discount_amount: Yup.string().test("not-negative", "Use 0 or more", isEmptyOrNotNegative),
  deposit_amount: Yup.string()
    .test("not-negative", "Use 0 or more", isEmptyOrNotNegative)
    .test("max", `The deposit can be at most ${MAX_DEPOSIT}`, isDepositInRange),
  notes: Yup.string().trim().max(MAX_NOTES_LENGTH, `Use ${MAX_NOTES_LENGTH} characters or fewer`),
});

// Same checks, plus "why are you changing it?" when editing.
export const editBookingSchema = bookingSchema.shape({
  reason: changeReasonRule,
});

// 0 is shown as an empty box, so "optional" fields look optional.
function moneyToText(amount: number): string {
  if (amount === 0) {
    return "";
  }
  return String(amount);
}

// customerId: who a new booking is for, if already known ("" = pick one).
export function getInitialValues(
  booking: BookingRow | null,
  customerId: string,
): BookingFormValues {
  if (booking === null) {
    return {
      user_id: customerId,
      car_id: "",
      pickup_branch_id: "",
      return_branch_id: "",
      pickup_at: "",
      return_at: "",
      status: "confirmed",
      discount_amount: "",
      deposit_amount: "",
      notes: "",
      reason: "",
    };
  }

  let notes = "";
  if (booking.notes !== null) {
    notes = booking.notes;
  }

  return {
    user_id: booking.user_id,
    car_id: booking.car_id,
    pickup_branch_id: booking.pickup_branch_id,
    return_branch_id: booking.return_branch_id,
    pickup_at: toDateTimeInputValue(booking.pickup_at),
    return_at: toDateTimeInputValue(booking.return_at),
    status: booking.status,
    discount_amount: moneyToText(booking.discount_amount),
    deposit_amount: moneyToText(booking.deposit_amount),
    notes: notes,
    reason: "",
  };
}
