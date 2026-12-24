// ---------------------------------------------------------------------
// Adds up the money of one booking, for the money card on the booking
// page: the rental price, the extra charges (not waived), and what has
// been paid. Only payments with status "paid" count.
// ---------------------------------------------------------------------
import type { Booking, BookingCharge, Payment } from "@/types/database";

export interface BookingMoney {
  // The rental price (price per day x days - discount).
  rentalPrice: number;
  // Rental payments that went through.
  rentalPaid: number;
  // rentalPrice - rentalPaid. More than 0 means the customer still owes.
  stillOwed: number;
  // Deposits taken.
  depositTaken: number;
  // Extra charges on the booking that are not waived.
  chargesDue: number;
  // Extra charge payments taken.
  extraCharges: number;
  // chargesDue - extraCharges. More than 0: charges still to pay.
  chargesStillOwed: number;
  // Money given back.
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

export function addUpPayments(
  booking: Booking,
  payments: Payment[],
  charges: BookingCharge[],
): BookingMoney {
  let rentalPaid = 0;
  let depositTaken = 0;
  let extraCharges = 0;
  let refunded = 0;

  for (const payment of payments) {
    if (payment.status !== "paid") {
      continue;
    }

    if (payment.kind === "rental") {
      rentalPaid = rentalPaid + payment.amount;
    } else if (payment.kind === "deposit") {
      depositTaken = depositTaken + payment.amount;
    } else if (payment.kind === "extra_charge") {
      extraCharges = extraCharges + payment.amount;
    } else if (payment.kind === "refund") {
      refunded = refunded + payment.amount;
    }
  }

  const chargesDue = addUpCharges(charges);

  return {
    rentalPrice: booking.total_amount,
    rentalPaid: rentalPaid,
    stillOwed: booking.total_amount - rentalPaid,
    depositTaken: depositTaken,
    chargesDue: chargesDue,
    extraCharges: extraCharges,
    chargesStillOwed: chargesDue - extraCharges,
    refunded: refunded,
  };
}
