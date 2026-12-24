// ---------------------------------------------------------------------
// Text helpers for showing a payment in a table.
// ---------------------------------------------------------------------
import { formatLabel, formatMoney } from "@/lib/format";
import type { PaymentRow } from "@/services/paymentsService";
import type { Payment } from "@/types/database";

// A real minus sign, which lines up better with digits than a hyphen.
const MINUS_SIGN = "−";

// "$120.00" for money in, "−$45.00" for a refund (money going back).
export function formatPaymentAmount(payment: Payment): string {
  const amountText = formatMoney(payment.amount);
  if (payment.kind === "refund") {
    return MINUS_SIGN + amountText;
  }
  return amountText;
}

// "Card", "Cash", "Bank transfer", or "From deposit" for money taken
// from the deposit the customer already paid.
export function getPaymentMethodLabel(payment: Payment): string {
  if (payment.method === "deposit") {
    return "From deposit";
  }
  return formatLabel(payment.method);
}

// When the money moved: paid_at once it went through, otherwise the
// time the payment was recorded.
export function getPaymentDate(payment: Payment): string {
  if (payment.paid_at !== null) {
    return payment.paid_at;
  }
  return payment.created_at;
}

// "BK-000123", or "—" when the admin's role can't read bookings.
export function getPaymentBookingNumber(payment: PaymentRow): string {
  if (payment.booking !== null) {
    return payment.booking.booking_number;
  }
  return "—";
}

// The customer's name, or "—" when it can't be read.
export function getPaymentCustomerName(payment: PaymentRow): string {
  if (payment.booking !== null && payment.booking.customer !== null) {
    return payment.booking.customer.full_name;
  }
  return "—";
}
