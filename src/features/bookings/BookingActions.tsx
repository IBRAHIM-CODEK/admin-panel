// ---------------------------------------------------------------------
// The buttons at the top of the booking page. Which ones show depends on
// the booking's status:
//   pending   -> Confirm, Edit, Cancel
//   confirmed -> Hand over car, Edit, No-show, Cancel
//   active    -> Take back car
//   completed / cancelled / no_show -> nothing (these are final)
// Only shown to admins with "bookings.write" (the page checks that).
// Every button asks the admin why (a reason that is kept in the logs).
// ---------------------------------------------------------------------
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Hint } from "@/components/shared/Hint";
import { getErrorMessage } from "@/lib/errors";
import { confirmBooking, markBookingNoShow } from "@/services/bookingsService";
import type { BookingRow } from "@/services/bookingsService";
import { BookingFormDialog } from "./BookingFormDialog";
import { CancelBookingDialog } from "./CancelBookingDialog";
import { HandOverDialog } from "./HandOverDialog";
import { TakeBackDialog } from "./TakeBackDialog";

interface BookingActionsProps {
  booking: BookingRow;
  // The car's last known odometer, to fill in the hand-over form.
  carOdometer: number | null;
  // The car can only be handed over to a verified customer.
  customerIsVerified: boolean;
  // Why the customer can't take the car (licence, age...), or null.
  driverProblem: string | null;
  // Filled in as the signature on the agreement.
  customerName: string;
  // Fuel level at handover, shown when taking the car back.
  fuelOut: number | null;
  // Called after any change, to reload the page.
  onChanged: () => void;
}

export function BookingActions({
  booking,
  carOdometer,
  customerIsVerified,
  driverProblem,
  customerName,
  fuelOut,
  onChanged,
}: BookingActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [handOverOpen, setHandOverOpen] = useState(false);
  const [takeBackOpen, setTakeBackOpen] = useState(false);

  async function handleConfirm(reason: string) {
    try {
      await confirmBooking(booking.id, reason);
      toast.success("Booking confirmed");
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleNoShow(reason: string) {
    try {
      await markBookingNoShow(booking.id, reason);
      toast.success("Marked as no-show");
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const status = booking.status;
  const showConfirm = status === "pending";
  const showHandOver = status === "confirmed";
  const showNoShow = status === "confirmed";
  const showTakeBack = status === "active";
  const showEditAndCancel = status === "pending" || status === "confirmed";

  // A disabled button can't be hovered, so the tooltip goes on a wrapper.
  let handOverTooltip = "Record the handover inspection and the signed agreement.";
  let canHandOver = true;
  if (!customerIsVerified) {
    handOverTooltip = "Verify the customer's driving licence first.";
    canHandOver = false;
  } else if (driverProblem !== null) {
    handOverTooltip = driverProblem;
    canHandOver = false;
  }
  // Only a disabled button needs its wrapper to be focusable.
  let handOverWrapperTabIndex = -1;
  if (!canHandOver) {
    handOverWrapperTabIndex = 0;
  }

  return (
    <>
      {showConfirm && (
        <ConfirmDialog
          triggerLabel="Confirm"
          title="Confirm this booking?"
          description="The customer can collect the car at the pickup time. If they have a website login, they get a message there."
          confirmLabel="Confirm booking"
          onConfirm={(reason) => handleConfirm(reason)}
        />
      )}

      {showHandOver && (
        // A disabled button gets no mouse events, so the hint sits on a
        // wrapper (tabIndex lets keyboard users reach the reason too).
        <Hint text={handOverTooltip}>
          <span
            tabIndex={handOverWrapperTabIndex}
            className="inline-flex rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Button disabled={!canHandOver} onClick={() => setHandOverOpen(true)}>
              Hand over car
            </Button>
          </span>
        </Hint>
      )}

      {showTakeBack && (
        <Hint text="Record the return check. Late return, fuel, cleaning and one-way fees are added by themselves where they apply. The car becomes available.">
          <Button onClick={() => setTakeBackOpen(true)}>Take back car</Button>
        </Hint>
      )}

      {showEditAndCancel && (
        <Hint text="Change the car, branches, times or price details. Asks for a reason.">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            Edit
          </Button>
        </Hint>
      )}

      {showNoShow && (
        <ConfirmDialog
          triggerLabel="No-show"
          title="Mark as no-show?"
          description="Use this when the customer never came to collect the car. It can't be undone."
          confirmLabel="Mark no-show"
          destructive
          onConfirm={(reason) => handleNoShow(reason)}
        />
      )}

      {showEditAndCancel && (
        <Hint text="Ends the booking and frees the car for these dates. You are asked why first.">
          <Button variant="destructive" onClick={() => setCancelOpen(true)}>
            Cancel booking
          </Button>
        </Hint>
      )}

      <BookingFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        booking={booking}
        onSaved={onChanged}
      />
      <CancelBookingDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        bookingId={booking.id}
        onDone={onChanged}
      />
      <HandOverDialog
        open={handOverOpen}
        onOpenChange={setHandOverOpen}
        bookingId={booking.id}
        customerName={customerName}
        carOdometer={carOdometer}
        onDone={onChanged}
      />
      <TakeBackDialog
        open={takeBackOpen}
        onOpenChange={setTakeBackOpen}
        bookingId={booking.id}
        odometerOut={booking.odometer_out}
        fuelOut={fuelOut}
        onDone={onChanged}
      />
    </>
  );
}
