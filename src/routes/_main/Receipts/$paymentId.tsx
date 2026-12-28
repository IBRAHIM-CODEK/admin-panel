// ---------------------------------------------------------------------
// Receipt for one paid payment (or refund), ready to print or save as
// PDF. Address: /Receipts/<payment id>. Opened from the payments card
// on the booking page.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  DocumentLine,
  DocumentSection,
  PrintableDocument,
} from "@/components/shared/PrintableDocument";
import { getTaxIncluded, showTaxNumber } from "@/features/payments/tax";
import { getPaymentMethodLabel } from "@/features/payments/paymentText";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel, formatMoney, showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchPaymentForReceipt } from "@/services/paymentsService";
import type { ReceiptPayment } from "@/services/paymentsService";
import { fetchRentalSettings } from "@/services/rentalService";
import type { RentalSettings } from "@/types/database";

export const Route = createFileRoute("/_main/Receipts/$paymentId")({
  beforeLoad: () => requirePermission("payments.read"),
  component: ReceiptPage,
});

interface ReceiptData {
  payment: ReceiptPayment;
  settings: RentalSettings;
}

// What the tax line says for this payment.
function describeTax(payment: ReceiptPayment, settings: RentalSettings): string {
  if (payment.kind === "deposit") {
    return `No ${settings.tax_name}: a refundable security deposit`;
  }
  if (payment.kind === "refund") {
    return "Money given back to the customer";
  }
  if (payment.method === "deposit") {
    return `Paid from the deposit. Includes ${settings.tax_name} of ${formatMoney(getTaxIncluded(payment.amount, settings.tax_rate))}`;
  }
  return `Includes ${settings.tax_name} of ${formatMoney(getTaxIncluded(payment.amount, settings.tax_rate))} (${settings.tax_rate}%)`;
}

// "Rental", or for a refund "Refund of RC-000038 (deposit)".
function describeWhatFor(payment: ReceiptPayment): string {
  if (payment.kind !== "refund") {
    return formatLabel(payment.kind);
  }
  if (payment.original === null || payment.original.receipt_number === null) {
    return "Refund";
  }
  return `Refund of ${payment.original.receipt_number} (${formatLabel(payment.original.kind).toLowerCase()})`;
}

function ReceiptPage() {
  const { paymentId } = Route.useParams();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchPaymentForReceipt(paymentId), fetchRentalSettings()])
      .then(([payment, settings]) => {
        if (!cancelled) {
          setData({ payment: payment, settings: settings });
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
  }, [paymentId]);

  if (errorMessage !== "") {
    return <PageHeader title="Receipt not found" description={errorMessage} />;
  }
  if (data === null) {
    return <Skeleton className="h-96 w-full max-w-3xl" />;
  }

  const { payment, settings } = data;

  if (payment.status !== "paid" || payment.receipt_number === null) {
    return (
      <PageHeader
        title="No receipt yet"
        description="This payment hasn't gone through, so it has no receipt."
      />
    );
  }

  let title = `Receipt ${payment.receipt_number}`;
  let amountLabel = "Amount received";
  if (payment.kind === "refund") {
    title = `Refund ${payment.receipt_number}`;
    amountLabel = "Amount refunded";
  }

  let customerName = "Unknown customer";
  let customerEmail = "Not recorded";
  let bookingNumber = "Unknown";
  if (payment.booking !== null) {
    bookingNumber = payment.booking.booking_number;
    if (payment.booking.customer !== null) {
      customerName = payment.booking.customer.full_name;
      customerEmail = payment.booking.customer.email;
    }
  }

  return (
    <PrintableDocument title={title} description={settings.business_name}>
      <DocumentSection title="From">
        <DocumentLine label="Business" value={settings.business_name} />
        {settings.tax_rate > 0 && (
          <DocumentLine
            label={settings.tax_number_label}
            value={showTaxNumber(settings.business_tax_number)}
          />
        )}
        <DocumentLine label="Address" value={showValue(settings.business_address)} />
        <DocumentLine label="Email" value={showValue(settings.business_email)} />
        <DocumentLine label="Phone" value={showValue(settings.business_phone)} />
      </DocumentSection>

      <DocumentSection title="Customer">
        <DocumentLine label="Name" value={customerName} />
        <DocumentLine label="Email" value={customerEmail} />
        <DocumentLine label="Booking" value={bookingNumber} />
      </DocumentSection>

      <DocumentSection title="Payment">
        <DocumentLine label="Date" value={formatDateTime(payment.paid_at)} />
        <DocumentLine label="For" value={describeWhatFor(payment)} />
        <DocumentLine label="Method" value={getPaymentMethodLabel(payment)} />
        <DocumentLine label="Reference" value={showValue(payment.reference)} />
        <DocumentLine label={amountLabel} value={formatMoney(payment.amount)} />
        {settings.tax_rate > 0 && (
          <DocumentLine label={settings.tax_name} value={describeTax(payment, settings)} />
        )}
      </DocumentSection>
    </PrintableDocument>
  );
}
