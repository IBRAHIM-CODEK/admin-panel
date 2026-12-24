import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChartLine, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { RentalStatCards } from "@/features/dashboard/RentalStatCards";
import { TodayAtCounterCard } from "@/features/dashboard/TodayAtCounterCard";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import { loadDashboard } from "@/store/slices/dashboardSlice";

export const Route = createFileRoute("/_main/Home")({
  component: HomePage,
});

function HomePage() {
  const dispatch = useAppDispatch();
  const { counts, todaysPickups, todaysReturns, loadStatus, errorMessage } = useAppSelector(
    (state) => state.dashboard,
  );
  const admin = useAppSelector((state) => state.auth.admin);

  const canReadUsers = useHasPermission("users.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");
  const canReadBookings = useHasPermission("bookings.read");
  const canReadPayments = useHasPermission("payments.read");
  const canReadReports = useHasPermission("reports.read");

  useEffect(() => {
    void dispatch(
      loadDashboard({
        users: canReadUsers,
        verification: false,
        cars: canReadCars,
        complaints: canReadComplaints,
        queries: false,
        bookings: canReadBookings,
        payments: canReadPayments,
      }),
    );
  }, [dispatch, canReadUsers, canReadCars, canReadComplaints, canReadBookings, canReadPayments]);

  const loading = loadStatus === "loading" || loadStatus === "idle";

  const greeting =
    admin !== null && admin.full_name !== "" ? `Welcome back, ${admin.full_name}` : "Welcome back";

  return (
    <>
      <PageHeader
        title={greeting}
        description="What needs doing today. Trends and downloads are on Analytics and Reports."
        actions={
          canReadReports && (
            <>
              <Button variant="outline" render={<Link to="/Analytics" />} nativeButton={false}>
                <ChartLine data-icon="inline-start" />
                Analytics
              </Button>
              <Button variant="outline" render={<Link to="/Reports" />} nativeButton={false}>
                <FileSpreadsheet data-icon="inline-start" />
                Reports
              </Button>
            </>
          )
        }
      />

      {loadStatus === "failed" && <p className="text-sm text-destructive">{errorMessage}</p>}

      {canReadBookings && (
        <section className="space-y-4">
          <RentalStatCards counts={counts} loading={loading} />
          <TodayAtCounterCard
            pickups={todaysPickups}
            returns={todaysReturns}
            pickupsCount={counts.pickupsToday}
            returnsCount={counts.returnsToday}
            loading={loading}
          />
        </section>
      )}
    </>
  );
}
