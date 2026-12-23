// ---------------------------------------------------------------------
// The row of key numbers at the top of the Home dashboard.
// Each card only shows if the admin's role can read that data.
// ---------------------------------------------------------------------
import { Car, CircleQuestionMark, MessageSquareWarning, ShieldCheck, Users } from "lucide-react";
import { useHasPermission } from "@/store/hooks";
import type { DashboardCounts } from "@/services/dashboardService";
import { StatCard } from "./StatCard";

interface StatCardsProps {
  counts: DashboardCounts;
  // While true, the cards show "…" instead of a number.
  loading: boolean;
}

export function StatCards({ counts, loading }: StatCardsProps) {
  const canReadUsers = useHasPermission("users.read");
  const canReadVerification = useHasPermission("verification.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");
  const canReadQueries = useHasPermission("queries.read");

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {canReadUsers && (
        <StatCard
          label="Users"
          value={counts.totalUsers}
          icon={Users}
          to="/Users"
          loading={loading}
        />
      )}
      {canReadVerification && (
        <StatCard
          label="Pending verifications"
          value={counts.pendingVerifications}
          icon={ShieldCheck}
          to="/Verification"
          loading={loading}
        />
      )}
      {canReadCars && (
        <StatCard
          label="Cars in use"
          value={counts.carsInUse}
          hint={`of ${counts.totalCars} cars`}
          icon={Car}
          to="/Cars"
          loading={loading}
        />
      )}
      {canReadComplaints && (
        <StatCard
          label="Open complaints"
          value={counts.openComplaints}
          icon={MessageSquareWarning}
          to="/Cars/Complaints"
          loading={loading}
        />
      )}
      {canReadQueries && (
        <StatCard
          label="Open car queries"
          value={counts.openQueries}
          icon={CircleQuestionMark}
          to="/Cars/Queries"
          loading={loading}
        />
      )}
    </div>
  );
}
