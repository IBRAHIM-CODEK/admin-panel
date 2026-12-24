// ---------------------------------------------------------------------
// "Extra charges" card on the booking page: late return, fuel, extra km
// and cleaning (added automatically when the car comes back), and any
// charges admins added (damage, tolls, fines...).
//   - "Add charge" needs bookings.write.
//   - "Waive" needs payments.write and a reason. A waived charge stays
//     on the list, crossed out, so nothing disappears.
// ---------------------------------------------------------------------
import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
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
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatMoney } from "@/lib/format";
import { waiveCharge } from "@/services/rentalService";
import { useHasPermission } from "@/store/hooks";
import type { Booking, BookingCharge } from "@/types/database";
import { AddChargeDialog } from "./AddChargeDialog";
import { getChargeKindLabel } from "./inspectionOptions";

// Columns in the table, not counting the buttons column.
const CHARGE_COLUMN_COUNT = 4;

interface WaiveButtonProps {
  charge: BookingCharge;
  onChanged: () => void;
}

function WaiveButton({ charge, onChanged }: WaiveButtonProps) {
  const [open, setOpen] = useState(false);

  async function handleWaive(reason: string) {
    try {
      await waiveCharge(charge.id, reason);
      toast.success("Charge waived");
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <>
      <Button size="xs" variant="outline" onClick={() => setOpen(true)}>
        Waive
      </Button>
      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        title="Waive this charge?"
        description={`The customer won't owe ${formatMoney(charge.amount)} for "${charge.description}". The charge stays on the booking, marked as waived. This can't be undone.`}
        confirmLabel="Waive charge"
        onConfirm={handleWaive}
      />
    </>
  );
}

interface ChargeRowProps {
  charge: BookingCharge;
  canWaive: boolean;
  onChanged: () => void;
}

function ChargeRow({ charge, canWaive, onChanged }: ChargeRowProps) {
  const isWaived = charge.waived_at !== null;

  let status = null;
  if (isWaived) {
    status = <span className="text-xs text-muted-foreground">Waived: {charge.waive_reason}</span>;
  } else if (charge.is_automatic) {
    status = (
      <Badge variant="secondary" title="Added by the rules on the Pricing page">
        Automatic
      </Badge>
    );
  }

  let actions = null;
  if (canWaive && !isWaived) {
    actions = <WaiveButton charge={charge} onChanged={onChanged} />;
  }

  return (
    <TableRow>
      <TableCell>{formatDateTime(charge.created_at)}</TableCell>
      <TableCell>{getChargeKindLabel(charge.kind)}</TableCell>
      <TableCell>
        <div className="flex flex-col gap-1">
          <span className={cn(isWaived && "line-through")}>{charge.description}</span>
          {status}
        </div>
      </TableCell>
      <TableCell className={cn("text-right", isWaived && "line-through text-muted-foreground")}>
        {formatMoney(charge.amount)}
      </TableCell>
      <TableCell className="text-right">{actions}</TableCell>
    </TableRow>
  );
}

interface BookingChargesCardProps {
  booking: Booking;
  charges: BookingCharge[];
  onChanged: () => void;
}

export function BookingChargesCard({ booking, charges, onChanged }: BookingChargesCardProps) {
  const canAdd = useHasPermission("bookings.write");
  const canWaive = useHasPermission("payments.write");
  const [addOpen, setAddOpen] = useState(false);

  // Charges can only go on bookings that are going ahead or done.
  const bookingTakesCharges =
    booking.status === "confirmed" || booking.status === "active" || booking.status === "completed";

  let addButton = null;
  if (canAdd && bookingTakesCharges) {
    addButton = (
      <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add charge
      </Button>
    );
  }

  let rows;
  if (charges.length === 0) {
    rows = (
      <TableMessageRow
        columns={CHARGE_COLUMN_COUNT + 1}
        message="No extra charges. Late return, fuel, extra km and cleaning are added automatically when the car comes back."
      />
    );
  } else {
    rows = charges.map((charge) => (
      <ChargeRow key={charge.id} charge={charge} canWaive={canWaive} onChanged={onChanged} />
    ));
  }

  return (
    <InfoCard title="Extra charges" actions={addButton}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-32">Added</TableHead>
            <TableHead>Kind</TableHead>
            <TableHead>What for</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{rows}</TableBody>
      </Table>
      <AddChargeDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        bookingId={booking.id}
        onDone={onChanged}
      />
    </InfoCard>
  );
}
