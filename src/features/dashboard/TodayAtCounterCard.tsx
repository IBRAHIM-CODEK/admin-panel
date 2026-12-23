// ---------------------------------------------------------------------
// Home dashboard card: today's work at the front desk. One table of
// cars to hand over today and one of cars due back today, earliest
// first. Click a row to open that booking.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import type { DashboardBooking } from "@/services/dashboardService";
import { useShowBookings } from "./useShowBookings";

// Booking, customer, car, time, branch and the arrow.
const COLUMN_COUNT = 6;

interface TodayAtCounterCardProps {
  pickups: DashboardBooking[];
  returns: DashboardBooking[];
  // How many there are in total. The lists only hold the first few.
  pickupsCount: number;
  returnsCount: number;
  loading: boolean;
}

export function TodayAtCounterCard({
  pickups,
  returns,
  pickupsCount,
  returnsCount,
  loading,
}: TodayAtCounterCardProps) {
  return (
    <InfoCard title="Today at the counter">
      <div className="grid gap-6 2xl:grid-cols-2">
        <CounterTable
          heading="Pickups"
          bookings={pickups}
          totalCount={pickupsCount}
          kind="pickup"
          emptyMessage="No pickups left today."
          loading={loading}
        />
        <CounterTable
          heading="Returns"
          bookings={returns}
          totalCount={returnsCount}
          kind="return"
          emptyMessage="No returns due today."
          loading={loading}
        />
      </div>
    </InfoCard>
  );
}

interface CounterTableProps {
  heading: string;
  bookings: DashboardBooking[];
  totalCount: number;
  // "pickup" shows the pickup time and branch, "return" the return ones.
  kind: "pickup" | "return";
  emptyMessage: string;
  loading: boolean;
}

function CounterTable({
  heading,
  bookings,
  totalCount,
  kind,
  emptyMessage,
  loading,
}: CounterTableProps) {
  const showBookings = useShowBookings();
  const showEmptyMessage = !loading && bookings.length === 0;
  // The list only holds the first few, so offer the full list if there are more.
  const hasMore = totalCount > bookings.length;

  let timingFilter = "pickup_today";
  if (kind === "return") {
    timingFilter = "return_today";
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">{heading}</h3>
        {hasMore && (
          <Link
            to="/Bookings"
            onClick={() => showBookings(timingFilter, "all")}
            className="text-sm text-primary hover:underline"
          >
            See all {totalCount}
          </Link>
        )}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Booking</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Car</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Branch</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {showEmptyMessage && <TableMessageRow columns={COLUMN_COUNT} message={emptyMessage} />}
          {bookings.map((booking) => (
            <CounterRow key={booking.id} booking={booking} kind={kind} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface CounterRowProps {
  booking: DashboardBooking;
  kind: "pickup" | "return";
}

function CounterRow({ booking, kind }: CounterRowProps) {
  let customerName = "—";
  if (booking.customer !== null) {
    customerName = booking.customer.full_name;
  }

  let carPlate = "—";
  if (booking.car !== null) {
    carPlate = booking.car.plate_number;
  }

  // A pickup happens at the pickup branch, a return at the return branch.
  let time = booking.pickup_at;
  let branch = booking.pickup_branch;
  if (kind === "return") {
    time = booking.return_at;
    branch = booking.return_branch;
  }

  let branchName = "—";
  if (branch !== null) {
    branchName = branch.name;
  }

  return (
    <LinkRow href={`/Bookings/${booking.id}`}>
      <TableCell className="font-medium">
        <Link
          to="/Bookings/$bookingId"
          params={{ bookingId: booking.id }}
          className="group-hover/row:underline"
        >
          {booking.booking_number}
        </Link>
      </TableCell>
      <TableCell>{customerName}</TableCell>
      <TableCell>{carPlate}</TableCell>
      <TableCell className="tabular-nums">{formatTime(time)}</TableCell>
      <TableCell className="text-muted-foreground">{branchName}</TableCell>
    </LinkRow>
  );
}

// Just the time, e.g. "9:30 am", in the admin's own time zone.
// The date isn't needed: every row on this card is today.
function formatTime(value: string): string {
  const date = new Date(value);
  return date.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
}
