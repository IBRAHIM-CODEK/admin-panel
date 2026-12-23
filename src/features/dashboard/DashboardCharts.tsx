// ---------------------------------------------------------------------
// The charts on the Home dashboard: recent activity per day, and
// "how many of each" breakdowns.
// Each chart only shows if the admin's role can read that data.
// ---------------------------------------------------------------------
import { useHasPermission } from "@/store/hooks";
import type { BreakdownTotal, DailyTotal } from "@/services/dashboardChartsService";
import { BreakdownChart } from "./BreakdownChart";
import { ComplaintsChart } from "./ComplaintsChart";
import { SignupsChart } from "./SignupsChart";

interface DashboardChartsProps {
  dailySignups: DailyTotal[];
  dailyComplaints: DailyTotal[];
  carsByStatus: BreakdownTotal[];
  complaintsByPriority: BreakdownTotal[];
}

export function DashboardCharts({
  dailySignups,
  dailyComplaints,
  carsByStatus,
  complaintsByPriority,
}: DashboardChartsProps) {
  const canReadUsers = useHasPermission("users.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");

  // Three columns on large screens. The per-day charts are wide and
  // take two of them; each breakdown chart takes the third.
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {canReadUsers && <SignupsChart days={dailySignups} className="lg:col-span-2" />}
      {canReadCars && (
        <BreakdownChart
          title="Fleet status"
          itemName="Cars"
          note="cars in the fleet"
          items={carsByStatus}
        />
      )}
      {canReadComplaints && <ComplaintsChart days={dailyComplaints} className="lg:col-span-2" />}
      {canReadComplaints && (
        <BreakdownChart
          title="Open complaints by priority"
          itemName="Complaints"
          note="open or in progress"
          items={complaintsByPriority}
        />
      )}
    </div>
  );
}
