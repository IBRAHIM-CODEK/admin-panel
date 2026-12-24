// ---------------------------------------------------------------------
// All database calls for the "payments" table: money taken for a
// booking (rental, deposit, extra charges) and money given back (refunds).
//
// Payments are never deleted. A paid payment can't be changed: if money
// has to go back, record a refund. The database stamps paid_at and
// recorded_by itself. Changing a payment's status needs the admin's
// reason, which the database keeps in the audit log.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { Payment, PaymentKind, PaymentMethod, PaymentStatus } from "@/types/database";

// The filters the Payments page can apply.
export interface PaymentFilters {
  // "all" or one of the payment kinds
  kind: string;
  // "all" or one of the payment statuses
  status: string;
  page: number;
}

// A payment plus the booking it belongs to and that booking's customer.
export interface PaymentRow extends Payment {
  booking: {
    booking_number: string;
    customer: { full_name: string } | null;
  } | null;
}

const PAYMENT_SELECT = "*, booking:bookings(booking_number, customer:users(full_name))";

// Load one page of payments, newest first.
export async function fetchPayments(filters: PaymentFilters): Promise<PagedResult<PaymentRow>> {
  let query = supabase.from("payments").select(PAYMENT_SELECT, { count: "exact" });

  if (filters.kind !== "all") {
    query = query.eq("kind", filters.kind);
  }
  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("created_at", { ascending: false })
    // Rows with the same created_at are sorted by id, so a row never
    // shows on two pages (or on none).
    .order("id")
    .range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as PaymentRow[], total: total };
}

// Every payment of one booking, oldest first (for the booking page).
export async function fetchPaymentsForBooking(bookingId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as Payment[];
}

// The values the "Record payment" form sends.
export interface PaymentInput {
  kind: PaymentKind;
  method: PaymentMethod;
  // Text from the form, e.g. "120.50"
  amount: string;
  // "paid" if the money is in, "pending" if it is still going through.
  status: PaymentStatus;
  reference: string;
  note: string;
  // Refunds only: the id of the payment being refunded ("" otherwise).
  refund_of: string;
}

export async function recordPayment(bookingId: string, input: PaymentInput): Promise<void> {
  let reference: string | null = input.reference.trim();
  if (reference === "") {
    reference = null;
  }

  let note: string | null = input.note.trim();
  if (note === "") {
    note = null;
  }

  let refundOf: string | null = null;
  if (input.kind === "refund") {
    refundOf = input.refund_of;
  }

  const { error } = await supabase.from("payments").insert({
    booking_id: bookingId,
    kind: input.kind,
    method: input.method,
    amount: Number(input.amount),
    status: input.status,
    reference: reference,
    note: note,
    refund_of: refundOf,
  });
  if (error) {
    throw new Error(error.message);
  }
}

// One payment with its booking and customer, for the receipt page.
export interface ReceiptPayment extends Payment {
  booking: {
    booking_number: string;
    customer: { full_name: string; email: string } | null;
  } | null;
  // Refunds only: the payment the money was given back for.
  original: { receipt_number: string | null; kind: PaymentKind } | null;
}

export async function fetchPaymentForReceipt(paymentId: string): Promise<ReceiptPayment> {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "*, booking:bookings(booking_number, customer:users(full_name, email)), original:payments!refund_of(receipt_number, kind)",
    )
    .eq("id", paymentId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as ReceiptPayment;
}

// A pending payment went through ("paid") or was declined ("failed").
// `reason` is why the admin changed it (kept in the audit log).
export async function setPaymentStatus(
  paymentId: string,
  status: PaymentStatus,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("payments")
    .update({ status: status })
    .eq("id", paymentId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}
