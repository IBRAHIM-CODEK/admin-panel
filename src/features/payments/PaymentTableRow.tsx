// ---------------------------------------------------------------------
// One row of the Payments table.
// If the admin can read bookings, the whole row opens the booking the
// payment belongs to. Otherwise it is a plain row: the booking page
// would only send them back to Home.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { TableCell, TableRow } from "@/components/ui/table";
import { LinkRow } from "@/components/shared/LinkRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDateTime, formatLabel, showValue } from "@/lib/format";
import type { PaymentRow } from "@/services/paymentsService";
import {
  formatPaymentAmount,
  getPaymentBookingNumber,
  getPaymentCustomerName,
  getPaymentDate,
  getPaymentMethodLabel,
} from "./paymentText";

interface PaymentTableRowProps {
  payment: PaymentRow;
  canOpenBooking: boolean;
}

export function PaymentTableRow({ payment, canOpenBooking }: PaymentTableRowProps) {
  const bookingNumber = getPaymentBookingNumber(payment);

  let bookingCell = <TableCell className="font-medium">{bookingNumber}</TableCell>;
  if (canOpenBooking) {
    bookingCell = (
      <TableCell className="font-medium">
        <Link
          to="/Bookings/$bookingId"
          params={{ bookingId: payment.booking_id }}
          className="group-hover/row:underline"
        >
          {bookingNumber}
        </Link>
      </TableCell>
    );
  }

  const cells = (
    <>
      <TableCell className="text-muted-foreground">
        {formatDateTime(getPaymentDate(payment))}
      </TableCell>
      {bookingCell}
      <TableCell>{getPaymentCustomerName(payment)}</TableCell>
      <TableCell>{formatLabel(payment.kind)}</TableCell>
      <TableCell>{getPaymentMethodLabel(payment)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatPaymentAmount(payment)}</TableCell>
      <TableCell>
        <StatusBadge value={payment.status} />
      </TableCell>
      <TableCell>
        <div>{showValue(payment.receipt_number)}</div>
        <div className="text-xs text-muted-foreground">{showValue(payment.reference)}</div>
      </TableCell>
    </>
  );

  if (canOpenBooking) {
    return <LinkRow href={`/Bookings/${payment.booking_id}`}>{cells}</LinkRow>;
  }

  // Same cells, plus an empty cell where the arrow would be.
  return (
    <TableRow>
      {cells}
      <TableCell />
    </TableRow>
  );
}
