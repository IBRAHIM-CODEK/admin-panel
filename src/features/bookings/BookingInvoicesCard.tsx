// ---------------------------------------------------------------------
// "Tax invoices" card on the booking page: the booking's invoices, an
// "Issue invoice" button, and "Void" for the one in force.
// An invoice is a snapshot: after changing the price or the charges,
// void the old invoice and issue a new one.
// Shown to admins with payments.read; the buttons need payments.write.
// ---------------------------------------------------------------------
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { FileTextIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatMoney } from "@/lib/format";
import { issueInvoice, voidInvoice } from "@/services/invoicesService";
import { useHasPermission } from "@/store/hooks";
import type { Booking, Invoice } from "@/types/database";

const COLUMN_COUNT = 5;

// Bookings in these states can be invoiced (same rule as the database).
const INVOICEABLE_STATUSES = ["confirmed", "active", "completed"];

interface BookingInvoicesCardProps {
  booking: Booking;
  invoices: Invoice[];
  onChanged: () => void;
}

export function BookingInvoicesCard({ booking, invoices, onChanged }: BookingInvoicesCardProps) {
  const canWrite = useHasPermission("payments.write");
  const [issuing, setIssuing] = useState(false);
  const [voiding, setVoiding] = useState<Invoice | null>(null);

  const hasInvoiceInForce = invoices.some((invoice) => invoice.status === "issued");
  const canBeInvoiced = INVOICEABLE_STATUSES.includes(booking.status);

  async function handleIssue() {
    setIssuing(true);
    try {
      await issueInvoice(booking.id);
      toast.success("Tax invoice issued");
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIssuing(false);
    }
  }

  async function handleVoid(reason: string) {
    if (voiding === null) {
      return;
    }
    try {
      await voidInvoice(voiding.id, reason);
      toast.success("Invoice voided. You can issue a new one.");
      setVoiding(null);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let issueButton = null;
  if (canWrite && canBeInvoiced && !hasInvoiceInForce) {
    issueButton = (
      <Button
        size="sm"
        variant="outline"
        disabled={issuing}
        onClick={() => void handleIssue()}
        title="Makes a numbered tax invoice from the rental price and the extra charges"
      >
        <FileTextIcon data-icon="inline-start" />
        {issuing ? "Issuing..." : "Issue invoice"}
      </Button>
    );
  }

  let emptyMessage = "No invoice yet.";
  if (!canBeInvoiced) {
    emptyMessage = "Invoices can be issued once the booking is confirmed.";
  }

  return (
    <InfoCard title="Tax invoices" actions={issueButton}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Issued</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.length === 0 && (
            <TableMessageRow columns={COLUMN_COUNT} message={emptyMessage} />
          )}
          {invoices.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableCell>
                <Link
                  to="/Invoices/$invoiceId"
                  params={{ invoiceId: invoice.id }}
                  target="_blank"
                  className="font-medium hover:underline"
                  title="Open the invoice to print or save as PDF"
                >
                  {invoice.invoice_number}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDateTime(invoice.issued_at)}
              </TableCell>
              <TableCell className="text-right">
                <div>{formatMoney(invoice.total)}</div>
                <div className="text-xs text-muted-foreground">
                  {invoice.tax_name} {formatMoney(invoice.tax_amount, invoice.currency_code)}
                </div>
              </TableCell>
              <TableCell>
                <StatusBadge value={invoice.status} />
                {invoice.void_reason !== null && (
                  <div className="text-xs text-muted-foreground">{invoice.void_reason}</div>
                )}
              </TableCell>
              <TableCell className="text-right">
                {canWrite && invoice.status === "issued" && (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setVoiding(invoice)}
                    title="The invoice stays, marked void. Issue a new one after."
                  >
                    Void
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ReasonDialog
        open={voiding !== null}
        onOpenChange={(open) => {
          if (!open) {
            setVoiding(null);
          }
        }}
        title="Void this invoice?"
        description="It stays on the booking, marked void, with your reason. You can then issue a new invoice with the current price and charges."
        confirmLabel="Void invoice"
        destructive
        onConfirm={handleVoid}
      />
    </InfoCard>
  );
}
