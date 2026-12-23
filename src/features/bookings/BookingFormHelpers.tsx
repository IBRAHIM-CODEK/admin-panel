// ---------------------------------------------------------------------
// Small pieces of the booking form that react to what the admin picks.
// Both must be placed inside the booking form's <Formik>.
// ---------------------------------------------------------------------
import { useEffect, useRef } from "react";
import { useFormikContext } from "formik";
import type { BookingInput } from "@/services/bookingsService";
import type { UserSummary } from "@/services/usersService";

// Most customers bring the car back where they picked it up, so the
// return branch copies the pickup branch, until the admin picks a
// different return branch themselves. Shows nothing.
export function ReturnBranchFollowsPickup() {
  const { values, setFieldValue } = useFormikContext<BookingInput>();
  const pickupBranchId = values.pickup_branch_id;
  const returnBranchId = values.return_branch_id;
  // The pickup branch before the latest change.
  const previousPickupBranchId = useRef(pickupBranchId);

  useEffect(() => {
    const returnStillFollowsPickup =
      returnBranchId === "" || returnBranchId === previousPickupBranchId.current;
    if (returnStillFollowsPickup && returnBranchId !== pickupBranchId) {
      void setFieldValue("return_branch_id", pickupBranchId);
    }
    previousPickupBranchId.current = pickupBranchId;
  }, [pickupBranchId, returnBranchId, setFieldValue]);

  return null;
}

interface CustomerVerificationNoteProps {
  // The picked customer, or null.
  customer: UserSummary | null;
}

// A warning (it doesn't stop the save) when the chosen customer's
// licence hasn't been checked: the car can't be handed over until it is.
export function CustomerVerificationNote({ customer }: CustomerVerificationNoteProps) {
  const { values } = useFormikContext<BookingInput>();

  // Nothing picked, or the note is about someone who is no longer picked.
  if (customer === null || customer.id !== values.user_id) {
    return null;
  }
  if (customer.verification_status === "verified") {
    return null;
  }
  const chosenCustomer = customer;

  return (
    <p className="text-sm text-amber-700 dark:text-amber-300">
      {chosenCustomer.full_name} isn't verified yet. You can still book, but the car can't be handed
      over until their driving licence is checked.
    </p>
  );
}
