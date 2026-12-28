// ---------------------------------------------------------------------
// One tax invoice, ready to print or save as PDF.
// Address: /Invoices/<invoice id>. Opened from the booking page.
// The invoice is a snapshot from when it was issued, so it never
// changes; a void invoice says so at the top.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  DocumentLine,
  DocumentSection,
  PrintableDocument,
} from "@/components/shared/PrintableDocument";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatMoney, showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchInvoice } from "@/services/invoicesService";
import type { InvoiceWithBooking } from "@/services/invoicesService";

export const Route = createFileRoute("/_main/Invoices/$invoiceId")({
  beforeLoad: () => requirePermission("payments.read"),
  component: InvoicePage,
});

function InvoicePage() {
  const { invoiceId } = Route.useParams();
  const [invoice, setInvoice] = useState<InvoiceWithBooking | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchInvoice(invoiceId)
      .then((loaded) => {
        if (!cancelled) {
          setInvoice(loaded);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(getErrorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  if (errorMessage !== "") {
    return <PageHeader title="Invoice not found" description={errorMessage} />;
  }
  if (invoice === null) {
    return <Skeleton className="h-96 w-full max-w-3xl" />;
  }

  let bookingNumber = "Unknown";
  if (invoice.booking !== null) {
    bookingNumber = invoice.booking.booking_number;
  }
  const balanceDue = Math.round((invoice.total - invoice.amount_paid) * 100) / 100;

  let balanceLabel = "Balance due";
  let balanceAmount = balanceDue;
  if (balanceDue < 0) {
    balanceLabel = "Paid in credit";
    balanceAmount = -balanceDue;
  }

  // The invoice keeps the currency and tax it was issued with.
  const currencyCode = invoice.currency_code;
  function showMoney(amount: number): string {
    return formatMoney(amount, currencyCode);
  }

  // A business that charges no tax gives a plain invoice.
  let documentName = "Invoice";
  let includingTax = "";
  if (invoice.tax_rate > 0) {
    documentName = "Tax invoice";
    includingTax = ` (incl. ${invoice.tax_name})`;
  }

  return (
    <PrintableDocument
      title={`${documentName} ${invoice.invoice_number}`}
      description={`Issued ${formatDateTime(invoice.issued_at)}`}
    >
      {invoice.status === "void" && (
        <p className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium text-destructive print:text-black">
          VOID: {invoice.void_reason} ({formatDateTime(invoice.voided_at)}). This invoice no longer
          applies.
        </p>
      )}

      <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <DocumentSection title="From">
          <DocumentLine label="Business" value={invoice.business_name} />
          {invoice.business_tax_number !== null && (
            <DocumentLine label={invoice.tax_number_label} value={invoice.business_tax_number} />
          )}
          <DocumentLine label="Address" value={showValue(invoice.business_address)} />
        </DocumentSection>
        <DocumentSection title="Bill to">
          <DocumentLine label="Name" value={invoice.customer_name} />
          <DocumentLine label="Email" value={invoice.customer_email} />
          <DocumentLine label="Booking" value={bookingNumber} />
        </DocumentSection>
      </div>

      <section className="flex flex-col gap-1 break-inside-avoid">
        <h2 className="border-b pb-1 font-semibold">Items</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount{includingTax}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoice.lines.map((line, index) => (
              <TableRow key={index}>
                <TableCell className="whitespace-normal">{line.description}</TableCell>
                <TableCell className="text-right">{showMoney(line.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-semibold">Total{includingTax}</TableCell>
              <TableCell className="text-right font-semibold">{showMoney(invoice.total)}</TableCell>
            </TableRow>
            {invoice.tax_rate > 0 && (
              <TableRow>
                <TableCell>
                  {invoice.tax_name} included ({invoice.tax_rate}%)
                </TableCell>
                <TableCell className="text-right">{showMoney(invoice.tax_amount)}</TableCell>
              </TableRow>
            )}
            <TableRow>
              <TableCell>Paid</TableCell>
              <TableCell className="text-right">{showMoney(invoice.amount_paid)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">{balanceLabel}</TableCell>
              <TableCell className="text-right font-semibold">{showMoney(balanceAmount)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </section>

      <p className="text-xs text-muted-foreground print:text-gray-600">
        {invoice.tax_rate > 0 && `Prices include ${invoice.tax_name}. `}Deposits are held as
        security and are not part of this invoice.
      </p>
    </PrintableDocument>
  );
}
