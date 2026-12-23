// ---------------------------------------------------------------------
// "Payments" card on the booking page: every payment of this booking,
// a "Record payment" button, and "Mark paid" / "Mark failed" for
// payments that are still going through.
// Buttons only show for admins with "payments.write".
// ---------------------------------------------------------------------
import { useState } from "react";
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
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel, formatMoney, showValue } from "@/lib/format";
import { setPaymentStatus } from "@/services/paymentsService";
import { useHasPermission } from "@/store/hooks";
import type { Booking, Payment, PaymentStatus } from "@/types/database";
import type { BookingMoney } from "./bookingMoney";
import { RecordPaymentDialog } from "./RecordPaymentDialog";

// Columns in the payments table, not counting the buttons column.
const PAYMENT_COLUMN_COUNT = 6;

interface PendingPaymentButtonsProps {
  paymentId: string;
  onChanged: () => void;
}

// "Mark paid" / "Mark failed" for one pending payment.
function PendingPaymentButtons({ paymentId, onChanged }: PendingPaymentButtonsProps) {
  const [working, setWorking] = useState(false);

  async function changeStatus(status: PaymentStatus) {
    setWorking(true);
    try {
      await setPaymentStatus(paymentId, status);
      if (status === "paid") {
        toast.success("Payment marked as paid");
      } else {
        toast.success("Payment marked as failed");
      }
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="flex justify-end gap-2">
      <Button size="xs" disabled={working} onClick={() => void changeStatus("paid")}>
        Mark paid
      </Button>
      <Button
        size="xs"
        variant="outline"
        disabled={working}
        onClick={() => void changeStatus("failed")}
      >
        Mark failed
      </Button>
    </div>
  );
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
            <TableHead>Reference</TableHead>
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
              <TableCell>{formatLabel(payment.kind)}</TableCell>
              <TableCell>{formatLabel(payment.method)}</TableCell>
              <TableCell className="font-medium">{formatPaymentAmount(payment)}</TableCell>
              <TableCell>
                <StatusBadge value={payment.status} />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {showValue(payment.reference)}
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
        money={money}
        onSaved={onChanged}
      />
    </InfoCard>
  );
}
