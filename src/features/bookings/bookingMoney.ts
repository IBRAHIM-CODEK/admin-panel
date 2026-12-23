// ---------------------------------------------------------------------
// Adds up the payments of one booking, for the money card on the
// booking page. Only payments with status "paid" count.
// ---------------------------------------------------------------------
import type { Booking, Payment } from "@/types/database";

export interface BookingMoney {
  // The rental price (price per day x days - discount).
  rentalPrice: number;
  // Rental payments that went through.
  rentalPaid: number;
  // rentalPrice - rentalPaid. More than 0 means the customer still owes.
  stillOwed: number;
  // Deposits taken.
  depositTaken: number;
  // Extra charges taken (fuel, cleaning, damage...).
  extraCharges: number;
  // Money given back.
  refunded: number;
}

export function addUpPayments(booking: Booking, payments: Payment[]): BookingMoney {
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

  return {
    rentalPrice: booking.total_amount,
    rentalPaid: rentalPaid,
    stillOwed: booking.total_amount - rentalPaid,
    depositTaken: depositTaken,
    extraCharges: extraCharges,
    refunded: refunded,
  };
}
