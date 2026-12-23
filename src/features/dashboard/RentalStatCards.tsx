// ---------------------------------------------------------------------
// The rental numbers at the top of the Home dashboard: cars to hand
// over today, cars due back today, cars out now and cars that are late.
// Only shown to admins who can read bookings.
// Clicking a card opens the Bookings page with the matching filter.
// ---------------------------------------------------------------------
import { CalendarArrowDown, CalendarArrowUp, CarFront, Clock } from "lucide-react";
import type { DashboardCounts } from "@/services/dashboardService";
import { StatCard } from "./StatCard";
import { useShowBookings } from "./useShowBookings";

interface RentalStatCardsProps {
  counts: DashboardCounts;
  // While true, the cards show "…" instead of a number.
  loading: boolean;
}

export function RentalStatCards({ counts, loading }: RentalStatCardsProps) {
  const showBookings = useShowBookings();

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Pickups today"
        value={counts.pickupsToday}
        hint="cars to hand over"
        icon={CalendarArrowUp}
        to="/Bookings"
        onClick={() => showBookings("pickup_today", "all")}
        loading={loading}
      />
      <StatCard
        label="Returns today"
        value={counts.returnsToday}
        hint="cars due back"
        icon={CalendarArrowDown}
        to="/Bookings"
        onClick={() => showBookings("return_today", "all")}
        loading={loading}
      />
      <StatCard
        label="Out now"
        value={counts.rentalsOut}
        hint="cars with customers"
        icon={CarFront}
        to="/Bookings"
        onClick={() => showBookings("all", "active")}
        loading={loading}
      />
      <StatCard
        label="Overdue"
        value={counts.overdueReturns}
        hint="past their return time"
        icon={Clock}
        to="/Bookings"
        onClick={() => showBookings("overdue", "all")}
        loading={loading}
        warning={counts.overdueReturns > 0}
      />
    </div>
  );
}
