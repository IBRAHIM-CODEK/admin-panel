// ---------------------------------------------------------------------
// Adds up the money of one booking, for the money card and the payment
// form on the booking page: the rental price, the extra charges (not
// waived), and what has been paid. Only payments with status "paid"
// count, except where noted.
// ---------------------------------------------------------------------
import type { Booking, BookingCharge, Payment, PaymentKind } from "@/types/database";

export interface BookingMoney {
  // The rental price (price per day x days - discount).
  rentalPrice: number;
  // Rental payments that went through, minus their refunds.
  rentalPaid: number;
  // rentalPrice - rentalPaid. More than 0 means the customer still owes.
  stillOwed: number;
  // Deposits taken.
  depositTaken: number;
  // The part of the deposit still held: deposits taken, minus what was
  // given back or used to pay. Pending refunds and pending payments
  // from the deposit count too (same rule as the database).
  depositHeld: number;
  // Extra charges on the booking that are not waived.
  chargesDue: number;
  // Extra charge payments taken, minus their refunds.
  extraCharges: number;
  // chargesDue - extraCharges. More than 0: charges still to pay.
  chargesStillOwed: number;
  // All money given back.
  refunded: number;
}

// The total of the charges that are still owed (not waived).
export function addUpCharges(charges: BookingCharge[]): number {
  let total = 0;
  for (const charge of charges) {
    if (charge.waived_at === null) {
      total = total + charge.amount;
    }
  }
  return total;
}

// The kind of the payment a refund was for, or null for old refunds
// that don't say.
function getRefundedKind(refund: Payment, payments: Payment[]): PaymentKind | null {
  const original = payments.find((payment) => payment.id === refund.refund_of);
  if (original === undefined) {
    return null;
  }
  return original.kind;
}

// Is this payment paid, or still going through (pending)?
function isPaidOrPending(payment: Payment): boolean {
  return payment.status === "paid" || payment.status === "pending";
}

export function addUpPayments(
  booking: Booking,
  payments: Payment[],
  charges: BookingCharge[],
): BookingMoney {
  let rentalPaid = 0;
  let depositTaken = 0;
  let depositHeld = 0;
  let extraCharges = 0;
  let refunded = 0;

  for (const payment of payments) {
    // Money used from the deposit (paid or still going through).
    if (payment.method === "deposit" && isPaidOrPending(payment)) {
      depositHeld = depositHeld - payment.amount;
    }

    if (payment.kind === "refund") {
      const refundedKind = getRefundedKind(payment, payments);
      if (refundedKind === "deposit" && isPaidOrPending(payment)) {
        depositHeld = depositHeld - payment.amount;
      }
      if (payment.status !== "paid") {
        continue;
      }
      refunded = refunded + payment.amount;
      if (refundedKind === "rental") {
        rentalPaid = rentalPaid - payment.amount;
      } else if (refundedKind === "extra_charge") {
        extraCharges = extraCharges - payment.amount;
      }
      continue;
    }

    if (payment.status !== "paid") {
      continue;
    }
    if (payment.kind === "rental") {
      rentalPaid = rentalPaid + payment.amount;
    } else if (payment.kind === "deposit") {
      depositTaken = depositTaken + payment.amount;
      depositHeld = depositHeld + payment.amount;
    } else if (payment.kind === "extra_charge") {
      extraCharges = extraCharges + payment.amount;
    }
  }

  const chargesDue = addUpCharges(charges);

  return {
    rentalPrice: booking.total_amount,
    rentalPaid: rentalPaid,
    stillOwed: booking.total_amount - rentalPaid,
    depositTaken: depositTaken,
    depositHeld: depositHeld,
    chargesDue: chargesDue,
    extraCharges: extraCharges,
    chargesStillOwed: chargesDue - extraCharges,
    refunded: refunded,
  };
}

// How much of a payment can still be refunded: its amount minus the
// refunds (paid or pending) already made for it.
export function getRefundableAmount(payment: Payment, payments: Payment[]): number {
  let left = payment.amount;
  for (const other of payments) {
    if (other.refund_of === payment.id && isPaidOrPending(other)) {
      left = left - other.amount;
    }
  }
  return Math.round(left * 100) / 100;
}
