// ---------------------------------------------------------------------
// Bookings page: searchable, filterable, paginated table of rentals.
// The "timing" filter is for the front desk: today's pickups, today's
// returns, and cars that should already be back.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { BookingFormDialog } from "@/features/bookings/BookingFormDialog";
import {
  BOOKING_SOURCE_FILTER_OPTIONS,
  BOOKING_STATUS_FILTER_OPTIONS,
  BOOKING_TIMING_FILTER_OPTIONS,
} from "@/features/bookings/bookingOptions";
import { WebsiteBadge } from "@/features/bookings/WebsiteBadge";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { BookingRow } from "@/services/bookingsService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadBookings,
  setBookingsPage,
  setBookingsSearch,
  setBookingsSourceFilter,
  setBookingsStatusFilter,
  setBookingsTimingFilter,
} from "@/store/slices/bookingsSlice";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Bookings/")({
  beforeLoad: () => requirePermission("bookings.read"),
  component: BookingsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 8;

interface BookingTableRowProps {
  booking: BookingRow;
}

// One booking in the table. The whole row opens the booking page.
function BookingTableRow({ booking }: BookingTableRowProps) {
  let customerName = "—";
  if (booking.customer !== null) {
    customerName = booking.customer.full_name;
  }

  let carPlate = "—";
  let carName = "";
  if (booking.car !== null) {
    carPlate = booking.car.plate_number;
    carName = `${booking.car.make} ${booking.car.model}`;
  }

  let pickupBranchName = "";
  if (booking.pickup_branch !== null) {
    pickupBranchName = booking.pickup_branch.name;
  }

  let returnBranchName = "";
  if (booking.return_branch !== null) {
    returnBranchName = booking.return_branch.name;
  }

  return (
    <LinkRow href={`/Bookings/${booking.id}`}>
      <TableCell>
        <Link
          to="/Bookings/$bookingId"
          params={{ bookingId: booking.id }}
          className="font-medium group-hover/row:underline"
        >
          {booking.booking_number}
        </Link>
        {booking.source === "website" && <WebsiteBadge className="ml-2" />}
      </TableCell>
      <TableCell>{customerName}</TableCell>
      <TableCell>
        {carPlate}
        <span className="block text-xs text-muted-foreground">{carName}</span>
      </TableCell>
      <TableCell>
        {formatDateTime(booking.pickup_at)}
        <span className="block text-xs text-muted-foreground">{pickupBranchName}</span>
      </TableCell>
      <TableCell>
        {formatDateTime(booking.return_at)}
        <span className="block text-xs text-muted-foreground">{returnBranchName}</span>
      </TableCell>
      <TableCell>{formatMoney(booking.total_amount)}</TableCell>
      <TableCell>
        <StatusBadge value={booking.status} />
      </TableCell>
    </LinkRow>
  );
}

function BookingsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.bookings,
  );
  const canEdit = useHasPermission("bookings.write");
  const [formOpen, setFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadBookings(filters));
  }, [dispatch, filters]);

  // A new booking opens straight away, so the admin can take payment.
  function openNewBooking(bookingId: string) {
    void navigate({ to: "/Bookings/$bookingId", params: { bookingId: bookingId } });
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No bookings match these filters." />
    );
  } else {
    tableBody = rows.map((booking) => <BookingTableRow key={booking.id} booking={booking} />);
  }

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Every rental: who has which car, where and when."
        actions={
          canEdit && (
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              New booking
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search booking number"
              onSearch={(text) => dispatch(setBookingsSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={BOOKING_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setBookingsStatusFilter(value))}
            />
            <FilterSelect
              label="Filter by pickup or return time"
              value={filters.timing}
              options={BOOKING_TIMING_FILTER_OPTIONS}
              onChange={(value) => dispatch(setBookingsTimingFilter(value))}
            />
            <FilterSelect
              label="Filter by where the booking came from"
              value={filters.source}
              options={BOOKING_SOURCE_FILTER_OPTIONS}
              onChange={(value) => dispatch(setBookingsSourceFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Pickup</TableHead>
              <TableHead>Return</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setBookingsPage(page))}
        />
      </TableCard>

      <BookingFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        booking={null}
        onSaved={openNewBooking}
      />
    </>
  );
}
