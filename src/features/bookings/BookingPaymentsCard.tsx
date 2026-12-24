// ---------------------------------------------------------------------
// "Payments" card on the booking page: every payment of this booking,
// a "Record payment" button, and "Mark paid" / "Mark failed" for
// payments that are still going through (these ask for a reason first).
// Buttons only show for admins with "payments.write".
// ---------------------------------------------------------------------
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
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
import { formatDateTime, formatLabel, formatMoney, showValue } from "@/lib/format";
import { setPaymentStatus } from "@/services/paymentsService";
import { useHasPermission } from "@/store/hooks";
import type { Booking, Payment, PaymentStatus } from "@/types/database";
import { getPaymentMethodLabel } from "@/features/payments/paymentText";
import type { BookingMoney } from "./bookingMoney";
import { RecordPaymentDialog } from "./RecordPaymentDialog";

// Columns in the payments table, not counting the buttons column.
const PAYMENT_COLUMN_COUNT = 6;

interface PendingPaymentButtonsProps {
  paymentId: string;
  onChanged: () => void;
}

// "Mark paid" / "Mark failed" for one pending payment. Each button opens
// a pop-up that asks for a reason (kept in the logs) before saving.
function PendingPaymentButtons({ paymentId, onChanged }: PendingPaymentButtonsProps) {
  const [reasonOpen, setReasonOpen] = useState(false);
  // The status the admin picked: "paid" or "failed".
  const [chosenStatus, setChosenStatus] = useState<PaymentStatus>("paid");

  function askForReason(status: PaymentStatus) {
    setChosenStatus(status);
    setReasonOpen(true);
  }

  async function changeStatus(reason: string) {
    try {
      await setPaymentStatus(paymentId, chosenStatus, reason);
      if (chosenStatus === "paid") {
        toast.success("Payment marked as paid");
      } else {
        toast.success("Payment marked as failed");
      }
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let dialogTitle = "Mark as paid?";
  let dialogDescription = "The money is in. A paid payment can't be changed after this.";
  let dialogButtonLabel = "Mark paid";
  let isDestructive = false;
  if (chosenStatus === "failed") {
    dialogTitle = "Mark as failed?";
    dialogDescription = "The payment was declined or the money never arrived.";
    dialogButtonLabel = "Mark failed";
    isDestructive = true;
  }

  return (
    <div className="flex justify-end gap-2">
      <Button size="xs" onClick={() => askForReason("paid")}>
        Mark paid
      </Button>
      <Button size="xs" variant="outline" onClick={() => askForReason("failed")}>
        Mark failed
      </Button>

      <ReasonDialog
        open={reasonOpen}
        onOpenChange={setReasonOpen}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel={dialogButtonLabel}
        destructive={isDestructive}
        onConfirm={(reason) => changeStatus(reason)}
      />
    </div>
  );
}

// "Rental", or for a refund "Refund for RC-000003".
function describeKind(payment: Payment, payments: Payment[]): string {
  if (payment.kind !== "refund") {
    return formatLabel(payment.kind);
  }
  const original = payments.find((item) => item.id === payment.refund_of);
  if (original === undefined || original.receipt_number === null) {
    return "Refund";
  }
  return `Refund for ${original.receipt_number}`;
}

// Refunds are money going back, so they show with a minus sign.
function formatPaymentAmount(payment: Payment): string {
  if (payment.kind === "refund") {
    return `−${formatMoney(payment.amount)}`;
  }
  return formatMoney(payment.amount);
}

interface BookingPaymentsCardProps {
  booking: Booking;
  payments: Payment[];
  money: BookingMoney;
  // Called after a payment is recorded or changed, to reload the page.
  onChanged: () => void;
}

export function BookingPaymentsCard({
  booking,
  payments,
  money,
  onChanged,
}: BookingPaymentsCardProps) {
  const canRecord = useHasPermission("payments.write");
  const [recordOpen, setRecordOpen] = useState(false);

  // One more column for the buttons when the admin can use them.
  let columnCount = PAYMENT_COLUMN_COUNT;
  if (canRecord) {
    columnCount = PAYMENT_COLUMN_COUNT + 1;
  }

  let recordButton = null;
  if (canRecord) {
    recordButton = (
      <Button size="sm" variant="outline" onClick={() => setRecordOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Record payment
      </Button>
    );
  }

  return (
    <InfoCard title="Payments" actions={recordButton}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Kind</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Receipt</TableHead>
            <TableHead>Paid at</TableHead>
            {canRecord && (
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.length === 0 && (
            <TableMessageRow columns={columnCount} message="No payments recorded yet." />
          )}
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell>{describeKind(payment, payments)}</TableCell>
              <TableCell>{getPaymentMethodLabel(payment)}</TableCell>
              <TableCell className="font-medium">{formatPaymentAmount(payment)}</TableCell>
              <TableCell>
                <StatusBadge value={payment.status} />
              </TableCell>
              <TableCell>
                {payment.receipt_number !== null && (
                  <Link
                    to="/Receipts/$paymentId"
                    params={{ paymentId: payment.id }}
                    target="_blank"
                    className="font-medium hover:underline"
                    title="Open the receipt to print or save as PDF"
                  >
                    {payment.receipt_number}
                  </Link>
                )}
                <div className="text-xs text-muted-foreground">{showValue(payment.reference)}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDateTime(payment.paid_at)}
              </TableCell>
              {canRecord && (
                <TableCell>
                  {payment.status === "pending" && (
                    <PendingPaymentButtons paymentId={payment.id} onChanged={onChanged} />
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <RecordPaymentDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        booking={booking}
        payments={payments}
        money={money}
        onSaved={onChanged}
      />
    </InfoCard>
  );
}
