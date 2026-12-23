// ---------------------------------------------------------------------
// Home dashboard: key numbers, charts of recent activity, plus the work
// that needs attention now (open complaints and pending verifications).
// Each part only shows if the admin's role can read that data.
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Car,
  CircleQuestionMark,
  IdCard,
  MessageSquareWarning,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowColumnHead, ClickableRow } from "@/components/shared/ClickableRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/TableCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { BreakdownChart } from "@/features/dashboard/BreakdownChart";
import { ComplaintsChart } from "@/features/dashboard/ComplaintsChart";
import { SignupsChart } from "@/features/dashboard/SignupsChart";
import { StatCard } from "@/features/dashboard/StatCard";
import { formatDate, formatLabel } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/Redux/hooks";
import { loadDashboard } from "@/Redux/slices/dashboardSlice";
import type { DashboardComplaint } from "@/services/dashboardService";

export const Route = createFileRoute("/_main/Home")({
  component: HomePage,
});

// "FLX-101" for a car complaint, "Ava Thompson" for a driver complaint.
function describeComplaintSubject(complaint: DashboardComplaint): string {
  if (complaint.car !== null) {
    return complaint.car.plate_number;
  }
  if (complaint.driver !== null) {
    return complaint.driver.full_name;
  }
  return formatLabel(complaint.subject_type);
}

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
    error,
  } = useAppSelector((state) => state.dashboard);
  const admin = useAppSelector((state) => state.auth.admin);

  // Which parts of the dashboard this admin may see.
  const canReadUsers = useHasPermission("users.read");
  const canReadVerification = useHasPermission("verification.read");
  const canReadDrivers = useHasPermission("drivers.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");
  const canReadQueries = useHasPermission("queries.read");

  useEffect(() => {
    void dispatch(
      loadDashboard({
        users: canReadUsers,
        verification: canReadVerification,
        drivers: canReadDrivers,
        cars: canReadCars,
        complaints: canReadComplaints,
        queries: canReadQueries,
      }),
    );
  }, [
    dispatch,
    canReadUsers,
    canReadVerification,
    canReadDrivers,
    canReadCars,
    canReadComplaints,
    canReadQueries,
  ]);

  const loading = loadStatus === "loading" || loadStatus === "idle";

  let greeting = "Welcome back";
  if (admin !== null && admin.full_name !== "") {
    greeting = `Welcome back, ${admin.full_name}`;
  }

  return (
    <>
      <PageHeader title={greeting} description="Here's what is happening across Flux today." />

      {loadStatus === "failed" && <p className="text-sm text-destructive">{error}</p>}

      {/* Key numbers */}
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
        {canReadDrivers && (
          <StatCard
            label="Active drivers"
            value={counts.activeDrivers}
            icon={IdCard}
            to="/Drivers"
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

      {/* Charts. Wide charts take two of the three columns on large screens. */}
      {loadStatus === "succeeded" && (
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
          {canReadComplaints && (
            <ComplaintsChart days={dailyComplaints} className="lg:col-span-2" />
          )}
          {canReadComplaints && (
            <BreakdownChart
              title="Open complaints by priority"
              itemName="Complaints"
              note="open or in progress"
              items={complaintsByPriority}
            />
          )}
        </div>
      )}

      {/* Work that needs attention */}
      <div className="grid gap-6 xl:grid-cols-2">
        {canReadComplaints && (
          <InfoCard title="Newest open complaints">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Complaint</TableHead>
                  <TableHead>About</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Created</TableHead>
                  <ArrowColumnHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {!loading && complaints.length === 0 && (
                  <TableMessageRow columns={5} message="No open complaints. Nice work." />
                )}
                {complaints.map((complaint) => (
                  <ClickableRow key={complaint.id} href={`/Complaints/${complaint.id}`}>
                    <TableCell className="max-w-56 truncate font-medium">
                      <Link
                        to="/Complaints/$complaintId"
                        params={{ complaintId: complaint.id }}
                        className="hover:underline"
                      >
                        {complaint.title}
                      </Link>
                    </TableCell>
                    <TableCell>{describeComplaintSubject(complaint)}</TableCell>
                    <TableCell>
                      <StatusBadge value={complaint.priority} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(complaint.created_at)}
                    </TableCell>
                  </ClickableRow>
                ))}
              </TableBody>
            </Table>
          </InfoCard>
        )}

        {canReadVerification && (
          <InfoCard
            title="Waiting longest for verification"
            actions={
              <Link to="/Verification" className="text-sm text-primary hover:underline">
                Review all
              </Link>
            }
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Document</TableHead>
                  <TableHead>Sent</TableHead>
                  <ArrowColumnHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {!loading && verifications.length === 0 && (
                  <TableMessageRow columns={4} message="No requests waiting." />
                )}
                {verifications.map((request) => {
                  let userName = "Unknown user";
                  if (request.user !== null) {
                    userName = request.user.full_name;
                  }
                  return (
                    <ClickableRow key={request.id} href={`/Users/${request.user_id}`}>
                      <TableCell>
                        <Link
                          to="/Users/$userId"
                          params={{ userId: request.user_id }}
                          className="font-medium hover:underline"
                        >
                          {userName}
                        </Link>
                      </TableCell>
                      <TableCell>{formatLabel(request.document_type)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(request.created_at)}
                      </TableCell>
                    </ClickableRow>
                  );
                })}
              </TableBody>
            </Table>
          </InfoCard>
        )}
      </div>
    </>
  );
}
