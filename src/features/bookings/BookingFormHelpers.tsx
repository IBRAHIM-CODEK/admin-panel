// ---------------------------------------------------------------------
// Small pieces of the booking form that react to what the admin picks.
// Both must be placed inside the booking form's <Formik>.
// ---------------------------------------------------------------------
import { useEffect, useRef } from "react";
import { useFormikContext } from "formik";
import type { BookingInput, CustomerOption } from "@/services/bookingsService";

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
  customers: CustomerOption[];
}

// A warning (it doesn't stop the save) when the chosen customer's
// licence hasn't been checked: the car can't be handed over until it is.
export function CustomerVerificationNote({ customers }: CustomerVerificationNoteProps) {
  const { values } = useFormikContext<BookingInput>();

  let chosenCustomer: CustomerOption | null = null;
  for (const customer of customers) {
    if (customer.id === values.user_id) {
      chosenCustomer = customer;
    }
  }

  if (chosenCustomer === null || chosenCustomer.verification_status === "verified") {
    return null;
  }

  return (
    <p className="text-sm text-amber-700 dark:text-amber-300">
      {chosenCustomer.full_name} isn't verified yet. You can still book, but the car can't be handed
      over until their driving licence is checked.
    </p>
  );
}
