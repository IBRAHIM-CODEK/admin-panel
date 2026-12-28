// ---------------------------------------------------------------------
// Every table the Reports page can download, as sheets for
// lib/exportTable.ts. One place, so a single table and the
// "Download all" Excel file always have the same columns.
// ---------------------------------------------------------------------
import { buildSheet } from "@/lib/exportTable";
import type { ExportColumn, ExportSheet } from "@/lib/exportTable";
import { formatDateTime, formatLabel } from "@/lib/format";
import type {
  BookingExportRow,
  BranchFinanceRow,
  CarUtilisationRow,
  FinanceSummary,
  InvoiceExportRow,
  PaymentExportRow,
} from "@/services/reportsService";
import { taxName } from "@/lib/region";

// ----- Money and tax statement -----

export interface StatementLine {
  label: string;
  // A short explanation under the label.
  hint?: string;
  amount: number;
  // A count (shown as a plain number) instead of money.
  isCount?: boolean;
  // Bold total lines.
  isTotal?: boolean;
  // Indented lines are part of the line above.
  isPart?: boolean;
}

// Money going out shows as negative, but 0 stays 0 (not "-0.00").
function moneyOut(amount: number): number {
  if (amount === 0) {
    return 0;
  }
  return -amount;
}

export function buildStatementLines(summary: FinanceSummary): StatementLine[] {
  return [
    {
      label: "Money in",
      hint: "Paid by card, cash or bank transfer. Money paid from a deposit is counted once, when the deposit came in.",
      amount: summary.money_in,
      isTotal: true,
    },
    { label: "Rental payments", amount: summary.rental_paid, isPart: true },
    { label: "Deposits taken", amount: summary.deposits_taken, isPart: true },
    { label: "Extra charges paid", amount: summary.extra_charges_paid, isPart: true },
    { label: "Refunds", hint: "Deposits given back included", amount: moneyOut(summary.refunds) },
    { label: "Net money in", amount: summary.net, isTotal: true },
    {
      label: "Tax invoices issued",
      hint: "Void invoices aren't counted",
      amount: summary.invoices_issued,
      isCount: true,
    },
    { label: `Invoiced, ${taxName()} included`, amount: summary.invoiced },
    { label: `${taxName()} on those invoices`, amount: summary.tax, isTotal: true },
    {
      label: "Extra charges added",
      hint: "Fuel, damage, cleaning, late return, one-way and so on",
      amount: summary.charges_raised,
    },
    { label: "Extra charges waived", amount: summary.charges_waived },
    { label: "Traffic fines received", amount: summary.fines_count, isCount: true },
    { label: "Traffic fines total", amount: summary.fines_total },
  ];
}

const STATEMENT_COLUMNS: ExportColumn<StatementLine>[] = [
  { header: "Line", value: (line) => line.label },
  { header: "Amount", value: (line) => line.amount, kind: "money" },
  { header: "Note", value: (line) => line.hint ?? null },
];

export function statementSheet(summary: FinanceSummary): ExportSheet {
  return buildSheet("Money and tax", STATEMENT_COLUMNS, buildStatementLines(summary));
}

// ----- By branch -----

const BRANCH_COLUMNS: ExportColumn<BranchFinanceRow>[] = [
  { header: "Branch", value: (row) => row.branch_name },
  { header: "Bookings picked up", value: (row) => row.bookings_count, kind: "number" },
  { header: "Booked value", value: (row) => row.booked_value, kind: "money" },
  { header: "Money in", value: (row) => row.money_in, kind: "money" },
  { header: "Refunds", value: (row) => row.refunds, kind: "money" },
  { header: "Net money in", value: (row) => row.net, kind: "money" },
];

export function branchSheet(rows: BranchFinanceRow[]): ExportSheet {
  return buildSheet("By branch", BRANCH_COLUMNS, rows);
}

// ----- Fleet use -----

const CAR_COLUMNS: ExportColumn<CarUtilisationRow>[] = [
  { header: "Plate", value: (row) => row.plate_number },
  { header: "Car", value: (row) => row.car_name },
  { header: "Branch", value: (row) => row.branch_name },
  { header: "Status now", value: (row) => formatLabel(row.car_status) },
  { header: "Rentals", value: (row) => row.rentals, kind: "number" },
  { header: "Days rented", value: (row) => row.days_rented, kind: "number" },
  { header: "Days in period", value: (row) => row.days_in_period, kind: "number" },
  { header: "Use %", value: (row) => row.utilisation_percent, kind: "percent" },
  { header: "Booked value", value: (row) => row.booked_value, kind: "money" },
];

export function carSheet(rows: CarUtilisationRow[]): ExportSheet {
  return buildSheet("Fleet use", CAR_COLUMNS, rows);
}

// Average use across the whole fleet, e.g. 42.5 (percent).
export function averageUse(rows: CarUtilisationRow[]): number {
  if (rows.length === 0) {
    return 0;
  }
  let total = 0;
  for (const row of rows) {
    total = total + row.utilisation_percent;
  }
  return Math.round((total / rows.length) * 10) / 10;
}

// ----- Detailed lists -----

function carName(row: BookingExportRow): string | null {
  if (row.car === null) {
    return null;
  }
  return `${row.car.make} ${row.car.model}`;
}

const BOOKING_COLUMNS: ExportColumn<BookingExportRow>[] = [
  { header: "Booking", value: (row) => row.booking_number },
  { header: "Status", value: (row) => formatLabel(row.status) },
  { header: "Customer", value: (row) => row.user?.full_name ?? null },
  { header: "Customer email", value: (row) => row.user?.email ?? null },
  { header: "Plate", value: (row) => row.car?.plate_number ?? null },
  { header: "Car", value: carName },
  { header: "Pickup branch", value: (row) => row.pickup_branch?.name ?? null },
  { header: "Return branch", value: (row) => row.return_branch?.name ?? null },
  { header: "Pickup", value: (row) => formatDateTime(row.pickup_at) },
  { header: "Return by", value: (row) => formatDateTime(row.return_at) },
  { header: "Days", value: (row) => row.rental_days, kind: "number" },
  { header: "Daily rate", value: (row) => row.daily_rate, kind: "money" },
  { header: "Discount", value: (row) => row.discount_amount, kind: "money" },
  { header: "Total", value: (row) => row.total_amount, kind: "money" },
];

export function bookingsSheet(rows: BookingExportRow[]): ExportSheet {
  return buildSheet("Bookings", BOOKING_COLUMNS, rows);
}

// Refunds are money out, so they show as negative amounts.
function signedAmount(row: PaymentExportRow): number {
  if (row.kind === "refund") {
    return -row.amount;
  }
  return row.amount;
}

const PAYMENT_COLUMNS: ExportColumn<PaymentExportRow>[] = [
  { header: "Receipt", value: (row) => row.receipt_number },
  { header: "Paid", value: (row) => formatDateTime(row.paid_at) },
  { header: "Booking", value: (row) => row.booking?.booking_number ?? null },
  { header: "Kind", value: (row) => formatLabel(row.kind) },
  { header: "Method", value: (row) => formatLabel(row.method) },
  { header: "Amount", value: signedAmount, kind: "money" },
  { header: "Reference", value: (row) => row.reference },
];

export function paymentsSheet(rows: PaymentExportRow[]): ExportSheet {
  return buildSheet("Payments", PAYMENT_COLUMNS, rows);
}

const INVOICE_COLUMNS: ExportColumn<InvoiceExportRow>[] = [
  { header: "Invoice", value: (row) => row.invoice_number },
  { header: "Issued", value: (row) => formatDateTime(row.issued_at) },
  { header: "Status", value: (row) => formatLabel(row.status) },
  { header: "Booking", value: (row) => row.booking?.booking_number ?? null },
  { header: "Customer", value: (row) => row.customer_name },
  { header: "Total incl. tax", value: (row) => row.total, kind: "money" },
  { header: "Currency", value: (row) => row.currency_code },
  { header: "Tax %", value: (row) => row.tax_rate, kind: "percent" },
  { header: "Tax", value: (row) => row.tax_amount, kind: "money" },
  { header: "Void reason", value: (row) => row.void_reason },
];

export function invoicesSheet(rows: InvoiceExportRow[]): ExportSheet {
  return buildSheet("Tax invoices", INVOICE_COLUMNS, rows);
}
