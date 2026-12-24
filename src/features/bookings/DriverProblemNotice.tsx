// ---------------------------------------------------------------------
// Amber box on the booking page when the customer can't take the car
// yet: no licence recorded, a licence that runs out before the car is
// due back, too young... The text comes from the database
// (booking_driver_problem), which runs the same check at handover.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { IdCardIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface DriverProblemNoticeProps {
  userId: string;
  problem: string;
}

export function DriverProblemNotice({ userId, problem }: DriverProblemNoticeProps) {
  return (
    <Alert className="border-amber-500/40 text-amber-700 dark:text-amber-300">
      <IdCardIcon />
      <AlertTitle>The car can't be handed over yet</AlertTitle>
      <AlertDescription>
        <p>
          {problem} Fix it on the{" "}
          <Link to="/Users/$userId" params={{ userId: userId }}>
            customer's page
          </Link>{" "}
          (Edit, Driver licence).
        </p>
      </AlertDescription>
    </Alert>
  );
}
