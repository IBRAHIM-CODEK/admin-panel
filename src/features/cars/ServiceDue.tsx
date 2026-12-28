// ---------------------------------------------------------------------
// When a car's next service is due (by date and/or odometer), with a
// warning badge when it is due soon or overdue.
// ---------------------------------------------------------------------
import { Badge } from "@/components/ui/badge";
import { daysUntil, formatDay } from "@/lib/format";
import type { Car } from "@/types/database";
import { isServiceDueSoon } from "./carExpiry";
import { formatDistance } from "@/lib/region";

interface ServiceDueProps {
  car: Car;
}

export function ServiceDue({ car }: ServiceDueProps) {
  const parts: string[] = [];
  if (car.next_service_due_date !== null) {
    parts.push(formatDay(car.next_service_due_date, "long"));
  }
  if (car.next_service_due_km !== null) {
    parts.push(formatDistance(car.next_service_due_km));
  }

  if (parts.length === 0) {
    return <span className="text-muted-foreground">Not entered</span>;
  }

  let warning = null;
  const overdueByDate =
    car.next_service_due_date !== null && daysUntil(car.next_service_due_date) < 0;
  const overdueByKm =
    car.next_service_due_km !== null && car.odometer_km >= car.next_service_due_km;
  if (overdueByDate || overdueByKm) {
    warning = (
      <Badge variant="secondary" className="bg-red-500/15 text-red-300">
        Overdue
      </Badge>
    );
  } else if (isServiceDueSoon(car)) {
    warning = (
      <Badge variant="secondary" className="bg-amber-500/15 text-amber-300">
        Due soon
      </Badge>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      {parts.join(" or ")}
      {warning}
    </span>
  );
}
