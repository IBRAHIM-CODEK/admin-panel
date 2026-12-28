// ---------------------------------------------------------------------
// Pop-up form to make a new booking or change one that hasn't started.
// Pass `booking={null}` to create, or a booking to edit.
// The database works out the price and refuses double bookings; this
// form checks what it can first and shows the database's message if not.
// Editing also asks for a reason, which is kept in the logs.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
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
import { FieldGroup } from "@/components/ui/field";
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { DetailItem } from "@/components/shared/DetailItem";
import { getErrorMessage } from "@/lib/errors";
import { createBooking, fetchBookableCars, updateBooking } from "@/services/bookingsService";
import type { BookingInput, BookingRow, CarOption } from "@/services/bookingsService";
import type { UserSummary } from "@/services/usersService";
import { UserPickerField } from "@/features/users/UserPickerField";
import { fetchOpenBranches } from "@/services/branchesService";
import type { Branch } from "@/types/database";
import { NEW_BOOKING_STATUS_OPTIONS } from "./bookingOptions";
import { bookingSchema, editBookingSchema, getInitialValues } from "./bookingFormValues";
import type { BookingFormValues } from "./bookingFormValues";
import { addMissingOption, buildBranchOptions, buildCarOptions } from "./bookingFormOptions";
import { CustomerVerificationNote, ReturnBranchFollowsPickup } from "./BookingFormHelpers";
import { BookingPriceEstimate, readMoneyBox } from "./BookingPriceEstimate";
import { BookingBranchNotes } from "./BookingBranchNotes";
import { withCurrency } from "@/lib/region";

interface BookingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = make a new booking
  booking: BookingRow | null;
  // Called with the booking's id after a successful save.
  onSaved: (bookingId: string) => void;
  // Optional: start a new booking with this customer already picked
  // (used on a customer's page).
  customerId?: string;
}

export function BookingFormDialog({
  open,
  onOpenChange,
  booking,
  onSaved,
  customerId = "",
}: BookingFormDialogProps) {
  const isCreating = booking === null;
  // The picked customer, for the "not verified yet" note.
  const [customer, setCustomer] = useState<UserSummary | null>(null);
  const [cars, setCars] = useState<CarOption[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Load the dropdown choices each time the form opens, so they are fresh.
  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;

    async function loadChoices() {
      try {
        const [loadedCars, loadedBranches] = await Promise.all([
          fetchBookableCars(),
          fetchOpenBranches(),
        ]);
        if (cancelled) {
          return;
        }
        setCars(loadedCars);
        setBranches(loadedBranches);
      } catch (error) {
        toast.error(getErrorMessage(error));
      }
    }

    void loadChoices();

    return () => {
      cancelled = true;
    };
  }, [open]);

  async function handleSubmit(values: BookingFormValues) {
    // Only the booking's own fields go to the service; the reason is
    // passed on its own. Number boxes give Formik numbers, but the
    // service expects text.
    const input: BookingInput = {
      user_id: values.user_id,
      car_id: values.car_id,
      pickup_branch_id: values.pickup_branch_id,
      return_branch_id: values.return_branch_id,
      pickup_at: values.pickup_at,
      return_at: values.return_at,
      status: values.status,
      discount_amount: String(readMoneyBox(values.discount_amount)),
      deposit_amount: String(readMoneyBox(values.deposit_amount)),
      notes: values.notes,
    };
    try {
      if (booking === null) {
        const newBookingId = await createBooking(input);
        toast.success("Booking made");
        onSaved(newBookingId);
      } else {
        await updateBooking(booking.id, input, values.reason);
        toast.success("Booking updated");
        onSaved(booking.id);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let validationSchema = bookingSchema;
  if (!isCreating) {
    validationSchema = editBookingSchema;
  }

  let carOptions = buildCarOptions(cars);
  let pickupBranchOptions = buildBranchOptions(branches);
  let returnBranchOptions = buildBranchOptions(branches);
  let title = "New booking";
  let description =
    "Book a car for a customer. The price is the car's price per day, changed by any pricing rules that match.";
  let customerName = "";

  if (booking !== null) {
    title = `Edit ${booking.booking_number}`;
    description = "Change the car, branches, dates or money of this booking.";
    if (booking.customer !== null) {
      customerName = booking.customer.full_name;
    }
    if (booking.car !== null) {
      const carLabel = `${booking.car.plate_number} · ${booking.car.make} ${booking.car.model} (current car)`;
      carOptions = addMissingOption(carOptions, booking.car_id, carLabel);
    }
    if (booking.pickup_branch !== null) {
      const label = `${booking.pickup_branch.name} (closed)`;
      pickupBranchOptions = addMissingOption(pickupBranchOptions, booking.pickup_branch_id, label);
    }
    if (booking.return_branch !== null) {
      const label = `${booking.return_branch.name} (closed)`;
      returnBranchOptions = addMissingOption(returnBranchOptions, booking.return_branch_id, label);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(booking, customerId)}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <ReturnBranchFollowsPickup />
              <FieldGroup className="gap-4">
                {isCreating && (
                  <>
                    <UserPickerField
                      name="user_id"
                      label="Customer"
                      activeOnly
                      onPicked={setCustomer}
                    />
                    <CustomerVerificationNote customer={customer} />
                  </>
                )}
                {!isCreating && <DetailItem label="Customer">{customerName}</DetailItem>}

                <SelectField
                  name="car_id"
                  label="Car"
                  help={"Only cars that are free for these dates can be booked."}
                  options={carOptions}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    name="pickup_branch_id"
                    label="Pickup branch"
                    options={pickupBranchOptions}
                  />
                  <SelectField
                    name="return_branch_id"
                    label="Return branch"
                    help={
                      "A different return branch adds that branch's one-way fee when the car comes back."
                    }
                    options={returnBranchOptions}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="pickup_at" label="Pickup" type="datetime-local" />
                  <TextField name="return_at" label="Return" type="datetime-local" />
                </div>
                <BookingBranchNotes branches={branches} />
                <BookingPriceEstimate booking={booking} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="discount_amount"
                    label={withCurrency("Discount", "optional")}
                    help={
                      "Taken off the total. Pricing rule discounts are added by themselves; use this for one-off deals."
                    }
                    type="number"
                  />
                  <TextField
                    name="deposit_amount"
                    label={withCurrency("Deposit", "optional")}
                    type="number"
                    description="Held during the rental and given back after."
                  />
                </div>
                {isCreating && (
                  <SelectField name="status" label="Status" options={NEW_BOOKING_STATUS_OPTIONS} />
                )}
                <TextareaField name="notes" label="Notes (optional)" rows={3} />
                {!isCreating && <ChangeReasonField />}
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
