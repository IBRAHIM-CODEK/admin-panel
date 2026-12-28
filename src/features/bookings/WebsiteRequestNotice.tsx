// ---------------------------------------------------------------------
// Shown on a booking the customer asked for on the website while it
// still waits for an admin: what to check before confirming it.
// ---------------------------------------------------------------------
import { GlobeIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDateTime } from "@/lib/format";
import type { Booking } from "@/types/database";

interface WebsiteRequestNoticeProps {
  booking: Booking;
}

export function WebsiteRequestNotice({ booking }: WebsiteRequestNoticeProps) {
  let signedText = "The customer hasn't signed the rental agreement yet.";
  if (booking.agreement_signed_name !== null && booking.agreement_signed_at !== null) {
    signedText = `They signed rental agreement ${booking.agreement_version} as "${booking.agreement_signed_name}" on ${formatDateTime(booking.agreement_signed_at)}.`;
  }

  return (
    <Alert className="border-sky-500/40 text-sky-700 dark:text-sky-300">
      <GlobeIcon />
      <AlertTitle>Booking request from the website</AlertTitle>
      <AlertDescription>
        The customer asked for this booking on {formatDateTime(booking.created_at)}. {signedText}{" "}
        The website already checked their licence, age and the branch hours. Confirm it, or cancel
        it with a reason: the customer gets a message on the website either way.
      </AlertDescription>
    </Alert>
  );
}
