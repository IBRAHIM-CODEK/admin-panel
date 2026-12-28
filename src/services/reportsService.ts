// ---------------------------------------------------------------------
// Data for the Reports and Analytics pages.
//
// The totals come from database functions (see
// supabase/migrations/20261225000700_reports.sql) that need the
// reports.read permission, so we only download the totals, never every
// payment. Dates are "YYYY-MM-DD", both days included, in the business's time.
//
// The detailed lists at the end (bookings, payments, tax invoices) are
// normal table reads, so they need bookings.read, payments.read etc.
// ---------------------------------------------------------------------
import { addDays, businessDayStart } from "@/lib/businessTime";
import { supabase } from "@/lib/supabaseClient";

// ----- Totals -----

export interface FinanceSummary {
  money_in: number;
  rental_paid: number;
  deposits_taken: number;
  extra_charges_paid: number;
  refunds: number;
  net: number;
  // Tax invoices issued (void ones not counted), tax included.
  invoiced: number;
  tax: number;
  invoices_issued: number;
  charges_raised: number;
  charges_waived: number;
  fines_total: number;
  fines_count: number;
  bookings_count: number;
  booked_value: number;
  cancelled_count: number;
}

export interface BranchFinanceRow {
  branch_id: string;
  branch_name: string;
  bookings_count: number;
  booked_value: number;
  money_in: number;
  refunds: number;
  net: number;
}

export interface CarUtilisationRow {
  car_id: string;
  plate_number: string;
  car_name: string;
  branch_name: string | null;
  car_status: string;
  rentals: number;
  days_rented: number;
  days_in_period: number;
  // 0-100: share of the period the car was out on a rental.
  utilisation_percent: number;
  booked_value: number;
}

// How long one row of a trend covers.
export type PeriodSize = "day" | "week" | "month";

export interface TrendRow {
  // First day of the day, week (Monday) or month.
  period_start: string;
  new_customers: number;
  bookings_made: number;
  cancellations: number;
  money_in: number;
  refunds: number;
  net: number;
  complaints_opened: number;
}

// Turn database errors into plain words.
function explainReportError(message: string): string {
  if (message.includes("can't see reports")) {
    return "You don't have access to reports. Ask the super admin.";
  }
  return message;
}

export async function fetchFinanceSummary(
  fromDate: string,
  toDate: string,
): Promise<FinanceSummary> {
  const { data, error } = await supabase.rpc("report_finance_summary", {
    from_date: fromDate,
    to_date: toDate,
  });
  if (error) {
    throw new Error(explainReportError(error.message));
  }
  // The function returns a table with exactly one row.
  const rows = data as FinanceSummary[];
  return rows[0];
}

export async function fetchFinanceByBranch(
  fromDate: string,
  toDate: string,
): Promise<BranchFinanceRow[]> {
  const { data, error } = await supabase.rpc("report_finance_by_branch", {
    from_date: fromDate,
    to_date: toDate,
  });
  if (error) {
    throw new Error(explainReportError(error.message));
  }
  return data as BranchFinanceRow[];
}

export async function fetchCarUtilisation(
  fromDate: string,
  toDate: string,
): Promise<CarUtilisationRow[]> {
  const { data, error } = await supabase.rpc("report_car_utilisation", {
    from_date: fromDate,
    to_date: toDate,
  });
  if (error) {
    throw new Error(explainReportError(error.message));
  }
  return data as CarUtilisationRow[];
}

export async function fetchTrends(
  fromDate: string,
  toDate: string,
  periodSize: PeriodSize,
): Promise<TrendRow[]> {
  const { data, error } = await supabase.rpc("report_trends", {
    from_date: fromDate,
    to_date: toDate,
    period_size: periodSize,
  });
  if (error) {
    throw new Error(explainReportError(error.message));
  }
  return data as TrendRow[];
}

// ----- Detailed lists for downloading -----

// The most rows one download holds. Pick a shorter period for more.
export const EXPORT_ROW_LIMIT = 5000;

// The start of the first day and the start of the day after the last
// one (the business's time, like the totals), for "between these dates" filters.
function periodBounds(fromDate: string, toDate: string): { start: string; end: string } {
  const dayAfter = addDays(toDate, 1);
  return { start: businessDayStart(fromDate), end: businessDayStart(dayAfter) };
}

export interface BookingExportRow {
  booking_number: string;
  status: string;
  pickup_at: string;
  return_at: string;
  rental_days: number;
  daily_rate: number;
  discount_amount: number;
  total_amount: number;
  user: { full_name: string; email: string } | null;
  car: { plate_number: string; make: string; model: string } | null;
  pickup_branch: { name: string } | null;
  return_branch: { name: string } | null;
}

// Bookings picked up in the period, oldest first.
export async function fetchBookingsForExport(
  fromDate: string,
  toDate: string,
): Promise<BookingExportRow[]> {
  const { start, end } = periodBounds(fromDate, toDate);
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "booking_number, status, pickup_at, return_at, rental_days, daily_rate, discount_amount, total_amount, " +
        "user:users(full_name, email), car:cars(plate_number, make, model), " +
        "pickup_branch:branches!pickup_branch_id(name), return_branch:branches!return_branch_id(name)",
    )
    .gte("pickup_at", start)
    .lt("pickup_at", end)
    .order("pickup_at")
    .limit(EXPORT_ROW_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as unknown as BookingExportRow[];
}

export interface PaymentExportRow {
  receipt_number: string | null;
  paid_at: string | null;
  kind: string;
  method: string;
  amount: number;
  status: string;
  reference: string | null;
  booking: { booking_number: string } | null;
}

// Payments paid in the period (refunds included), oldest first.
export async function fetchPaymentsForExport(
  fromDate: string,
  toDate: string,
): Promise<PaymentExportRow[]> {
  const { start, end } = periodBounds(fromDate, toDate);
  const { data, error } = await supabase
    .from("payments")
    .select(
      "receipt_number, paid_at, kind, method, amount, status, reference, booking:bookings(booking_number)",
    )
    .eq("status", "paid")
    .gte("paid_at", start)
    .lt("paid_at", end)
    .order("paid_at")
    .limit(EXPORT_ROW_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as unknown as PaymentExportRow[];
}

export interface InvoiceExportRow {
  invoice_number: string;
  issued_at: string;
  status: string;
  customer_name: string;
  total: number;
  currency_code: string;
  tax_rate: number;
  tax_amount: number;
  void_reason: string | null;
  booking: { booking_number: string } | null;
}

// Tax invoices issued in the period (void ones too, marked), oldest first.
export async function fetchInvoicesForExport(
  fromDate: string,
  toDate: string,
): Promise<InvoiceExportRow[]> {
  const { start, end } = periodBounds(fromDate, toDate);
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "invoice_number, issued_at, status, customer_name, total, currency_code, tax_rate, tax_amount, void_reason, " +
        "booking:bookings(booking_number)",
    )
    .gte("issued_at", start)
    .lt("issued_at", end)
    .order("issued_at")
    .limit(EXPORT_ROW_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as unknown as InvoiceExportRow[];
}
