// ---------------------------------------------------------------------
// Pop-up for cancelling a booking. A reason is required (the database
// refuses a cancel without one). Cancelling is final.
// The same reason is saved on the booking and kept in the logs, so the
// admin only types it once.
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TextareaField } from "@/components/form/FormFields";
import { MAX_REASON_LENGTH, MIN_REASON_LENGTH } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { cancelBooking } from "@/services/bookingsService";

const cancelSchema = Yup.object({
  reason: Yup.string()
    .trim()
    .min(MIN_REASON_LENGTH, "Write a short reason")
    .max(MAX_REASON_LENGTH, `Use ${MAX_REASON_LENGTH} characters or fewer`)
    .required("A reason is required to cancel"),
});

interface CancelValues {
  reason: string;
}

interface CancelBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  // Called after the booking was cancelled, to reload the page.
  onDone: () => void;
}

export function CancelBookingDialog({
  open,
  onOpenChange,
  bookingId,
  onDone,
}: CancelBookingDialogProps) {
  async function handleSubmit(values: CancelValues) {
    try {
      await cancelBooking(bookingId, values.reason);
      toast.success("Booking cancelled");
      onDone();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel this booking?</DialogTitle>
          <DialogDescription>
            The car becomes free for these dates again. A cancelled booking can't be reopened. If
            the customer paid, record a refund afterwards. If they have a website login, they get a
            message there with your reason, so write it for them to read.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={{ reason: "" }}
          validationSchema={cancelSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <TextareaField
                name="reason"
                label="Reason"
                placeholder="e.g. The car needs a repair and won't be ready in time."
                rows={3}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Keep booking
                </Button>
                <Button type="submit" variant="destructive" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Cancelling..." : "Cancel booking"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
