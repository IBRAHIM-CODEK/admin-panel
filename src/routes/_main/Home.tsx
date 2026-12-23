// ---------------------------------------------------------------------
// Home dashboard: key numbers, charts of recent activity, plus the work
// that needs attention now (open complaints and pending verifications).
// Each part only shows if the admin's role can read that data.
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";
import { DashboardCharts } from "@/features/dashboard/DashboardCharts";
import { NewestComplaintsCard } from "@/features/dashboard/NewestComplaintsCard";
import { StatCards } from "@/features/dashboard/StatCards";
import { WaitingVerificationsCard } from "@/features/dashboard/WaitingVerificationsCard";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import { loadDashboard } from "@/store/slices/dashboardSlice";

export const Route = createFileRoute("/_main/Home")({
  component: HomePage,
});

function HomePage() {
  const dispatch = useAppDispatch();
  const {
    counts,
    complaints,
    verifications,
    dailySignups,
    dailyComplaints,
    carsByStatus,
    complaintsByPriority,
    loadStatus,
    errorMessage,
  } = useAppSelector((state) => state.dashboard);
  const admin = useAppSelector((state) => state.auth.admin);

  // Which parts of the dashboard this admin may see.
  const canReadUsers = useHasPermission("users.read");
  const canReadVerification = useHasPermission("verification.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");
  const canReadQueries = useHasPermission("queries.read");

  useEffect(() => {
    void dispatch(
      loadDashboard({
        users: canReadUsers,
        verification: canReadVerification,
        cars: canReadCars,
        complaints: canReadComplaints,
        queries: canReadQueries,
      }),
    );
  }, [dispatch, canReadUsers, canReadVerification, canReadCars, canReadComplaints, canReadQueries]);

  const loading = loadStatus === "loading" || loadStatus === "idle";

  let greeting = "Welcome back";
  if (admin !== null && admin.full_name !== "") {
    greeting = `Welcome back, ${admin.full_name}`;
  }

  return (
    <>
      <PageHeader title={greeting} description="Here's what is happening across Flux today." />

      {loadStatus === "failed" && <p className="text-sm text-destructive">{errorMessage}</p>}

      <StatCards counts={counts} loading={loading} />

      {loadStatus === "succeeded" && (
        <DashboardCharts
          dailySignups={dailySignups}
          dailyComplaints={dailyComplaints}
          carsByStatus={carsByStatus}
          complaintsByPriority={complaintsByPriority}
        />
      )}

      {/* Work that needs attention */}
      <div className="grid gap-6 xl:grid-cols-2">
        {canReadComplaints && <NewestComplaintsCard complaints={complaints} loading={loading} />}
        {canReadVerification && (
          <WaitingVerificationsCard verifications={verifications} loading={loading} />
        )}
      </div>
    </>
  );
}
