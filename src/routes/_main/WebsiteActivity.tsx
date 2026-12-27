// ---------------------------------------------------------------------
// Website activity: what customers did on the customer website, newest
// first (sign-ups, booking requests, cancellations, licence checks,
// complaints, questions), and a few numbers at the top.
//
// To stop a customer using the website, open their page and change
// their status: "suspended" puts the account on hold, "banned" closes it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarRange, Globe, UserCheck } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { StatCard } from "@/features/dashboard/StatCard";
import { ACTIVITY_KIND_FILTER_OPTIONS, activityKindLabel } from "@/features/website/websiteOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchWebsiteSummary } from "@/services/websiteService";
import type { WebsiteActivityRow, WebsiteSummary } from "@/services/websiteService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import { setBookingsSourceFilter, setBookingsStatusFilter } from "@/store/slices/bookingsSlice";
import {
  loadWebsiteActivity,
  setWebsiteActivityKind,
  setWebsiteActivityPage,
} from "@/store/slices/websiteActivitySlice";

export const Route = createFileRoute("/_main/WebsiteActivity")({
  beforeLoad: () => requirePermission("users.read"),
  component: WebsiteActivityPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 4;

interface ActivityTableRowProps {
  activity: WebsiteActivityRow;
  canReadBookings: boolean;
}

function ActivityTableRow({ activity, canReadBookings }: ActivityTableRowProps) {
  let customerCell = <span className="text-muted-foreground">Unknown customer</span>;
  if (activity.customer !== null) {
    customerCell = (
      <Link
        to="/Users/$userId"
        params={{ userId: activity.user_id }}
        className="font-medium hover:underline"
      >
        {activity.customer.full_name}
        <span className="block text-xs font-normal text-muted-foreground">
          {activity.customer.email}
        </span>
      </Link>
    );
  }

  let bookingLink = null;
  if (activity.booking_id !== null && canReadBookings) {
    bookingLink = (
      <Link
        to="/Bookings/$bookingId"
        params={{ bookingId: activity.booking_id }}
        className="text-sm text-primary hover:underline"
      >
        Open booking
      </Link>
    );
  }

  let statusCell = null;
  if (activity.customer !== null && activity.customer.status !== "active") {
    statusCell = <StatusBadge value={activity.customer.status} />;
  }

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{formatDateTime(activity.created_at)}</TableCell>
      <TableCell>
        {customerCell}
        {statusCell}
      </TableCell>
      <TableCell>
        <span className="font-medium">{activityKindLabel(activity.kind)}</span>
        <span className="block text-sm text-muted-foreground">{activity.summary}</span>
      </TableCell>
      <TableCell>{bookingLink}</TableCell>
    </TableRow>
  );
}

function WebsiteActivityPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.websiteActivity,
  );
  const canReadBookings = useHasPermission("bookings.read");
  const [summary, setSummary] = useState<WebsiteSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");

  // Load the table again whenever the filter or the page changes.
  useEffect(() => {
    void dispatch(loadWebsiteActivity(filters));
  }, [dispatch, filters]);

  // The numbers at the top, once when the page opens.
  useEffect(() => {
    let cancelled = false;
    fetchWebsiteSummary(canReadBookings)
      .then((loaded) => {
        if (!cancelled) {
          setSummary(loaded);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSummaryError(getErrorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canReadBookings]);

  // The "waiting" card opens Bookings showing only website requests
  // that still wait for an admin.
  function showWaitingRequests() {
    dispatch(setBookingsSourceFilter("website"));
    dispatch(setBookingsStatusFilter("pending"));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="Nothing has happened on the website yet." />
    );
  } else {
    tableBody = rows.map((activity) => (
      <ActivityTableRow key={activity.id} activity={activity} canReadBookings={canReadBookings} />
    ));
  }

  let accounts = 0;
  let seenThisWeek = 0;
  let waitingRequests: number | null = null;
  if (summary !== null) {
    accounts = summary.accounts;
    seenThisWeek = summary.seenThisWeek;
    waitingRequests = summary.waitingRequests;
  }

  return (
    <>
      <PageHeader
        title="Website activity"
        description="What customers do on the website. To stop someone, open their page and put the account on hold (suspended) or close it (banned)."
      />

      {summaryError !== "" && <p className="text-sm text-destructive">{summaryError}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Website customers"
          value={accounts}
          icon={Globe}
          to="/Users"
          loading={summary === null}
        />
        <StatCard
          label="Seen in the last 7 days"
          value={seenThisWeek}
          hint={`of ${accounts} website customers`}
          icon={UserCheck}
          to="/Users"
          loading={summary === null}
        />
        {waitingRequests !== null && (
          <StatCard
            label="Booking requests waiting"
            value={waitingRequests}
            icon={CalendarRange}
            to="/Bookings"
            onClick={showWaitingRequests}
            loading={summary === null}
            warning={waitingRequests > 0}
          />
        )}
      </div>

      <TableCard
        toolbar={
          <FilterSelect
            label="Filter by what they did"
            value={filters.kind}
            options={ACTIVITY_KIND_FILTER_OPTIONS}
            onChange={(value) => dispatch(setWebsiteActivityKind(value))}
          />
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>What they did</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setWebsiteActivityPage(page))}
        />
      </TableCard>
    </>
  );
}
