// ---------------------------------------------------------------------
// The five busiest and the five quietest cars in the period. Quiet
// cars may be better off at a busier branch (plan a transfer from the
// branch page) or may have a problem worth checking.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { InfoCard } from "@/components/shared/InfoCard";
import type { CarUtilisationRow } from "@/services/reportsService";

const HOW_MANY = 5;

function CarList({ title, cars }: { title: string; cars: CarUtilisationRow[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      {cars.length === 0 && <p className="text-sm text-muted-foreground">No cars yet.</p>}
      <ol className="flex flex-col gap-2">
        {cars.map((car) => (
          <li key={car.car_id} className="flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <Link
                to="/Cars/$carId"
                params={{ carId: car.car_id }}
                className="font-medium underline-offset-4 hover:underline"
              >
                {car.plate_number}
              </Link>
              <div className="truncate text-xs text-muted-foreground">
                {car.car_name}
                {car.branch_name && ` · ${car.branch_name}`}
              </div>
            </div>
            <span className="shrink-0 tabular-nums">{car.utilisation_percent}%</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function CarUseLists({
  cars,
  className,
}: {
  cars: CarUtilisationRow[];
  className?: string;
}) {
  // The rows come busiest first. Only active cars count as "quiet": a car
  // that is off the road on purpose isn't news.
  const busiest = cars.slice(0, HOW_MANY);
  const quietest = cars
    .filter((car) => car.car_status !== "inactive")
    .slice(-HOW_MANY)
    .reverse();

  return (
    <div className={className}>
      <InfoCard title="Busiest and quietest cars">
        <div className="grid gap-6 sm:grid-cols-2">
          <CarList title="Busiest" cars={busiest} />
          <CarList title="Quietest" cars={quietest} />
        </div>
      </InfoCard>
    </div>
  );
}
