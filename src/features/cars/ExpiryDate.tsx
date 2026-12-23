// ---------------------------------------------------------------------
// A registration or insurance expiry date, with a warning when it has
// passed or is coming up soon.
// ---------------------------------------------------------------------
import { Badge } from "@/components/ui/badge";
import { daysUntil, formatDay } from "@/lib/format";

// Start warning this many days before the date.
const WARN_DAYS_BEFORE = 30;

interface ExpiryDateProps {
  // A calendar day like "2027-03-01", or null if not entered.
  day: string | null;
}

export function ExpiryDate({ day }: ExpiryDateProps) {
  if (day === null) {
    return <span className="text-muted-foreground">Not entered</span>;
  }

  const daysLeft = daysUntil(day);

  let warning = null;
  if (daysLeft < 0) {
    warning = (
      <Badge variant="secondary" className="bg-red-500/15 text-red-300">
        Expired
      </Badge>
    );
  } else if (daysLeft <= WARN_DAYS_BEFORE) {
    warning = (
      <Badge variant="secondary" className="bg-amber-500/15 text-amber-300">
        {daysLeft} days left
      </Badge>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      {formatDay(day, "long")}
      {warning}
    </span>
  );
}
