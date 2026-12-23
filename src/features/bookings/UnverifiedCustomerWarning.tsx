// ---------------------------------------------------------------------
// Amber box on the booking page when the customer's driving licence
// hasn't been checked. The car can't be handed over until it is.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface UnverifiedCustomerWarningProps {
  userId: string;
  customerName: string;
}

export function UnverifiedCustomerWarning({
  userId,
  customerName,
}: UnverifiedCustomerWarningProps) {
  return (
    <Alert className="border-amber-500/40 text-amber-700 dark:text-amber-300">
      <TriangleAlertIcon />
      <AlertTitle>{customerName} isn't verified yet</AlertTitle>
      <AlertDescription>
        <p>
          The car can't be handed over until their driving licence is checked. "Hand over car" stays
          off until then. See where their verification is on the{" "}
          <Link to="/Users/$userId" params={{ userId: userId }}>
            customer's page
          </Link>
          .
        </p>
      </AlertDescription>
    </Alert>
  );
}
