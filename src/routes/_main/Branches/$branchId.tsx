// ---------------------------------------------------------------------
// One branch's page: details, opening hours, today's pickups and
// returns (late returns in red), the cars that live here, and cars
// being moved in or out.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import dayjs from "dayjs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArchivedNotice } from "@/components/shared/ArchivedNotice";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { BranchFormDialog } from "@/features/branches/BranchFormDialog";
import { BranchHoursDialog } from "@/features/branches/BranchHoursDialog";
import { BranchTransfersCard } from "@/features/branches/BranchTransfersCard";
import { PlanTransferDialog } from "@/features/branches/PlanTransferDialog";
import { BranchStaffCard } from "@/features/staff/BranchStaffCard";
import { describeDayHours, WEEKDAY_NAMES } from "@/features/branches/branchHoursText";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatMoney, showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchAdminChoices } from "@/services/adminsService";
import type { AdminChoice } from "@/services/adminsService";
import { fetchCarsAtBranch, fetchPickupsDue, fetchReturnsDue } from "@/services/branchDayService";
import type { BranchBooking, BranchCar } from "@/services/branchDayService";
import { fetchBranchById, fetchBranchHours, fetchOpenBranches } from "@/services/branchesService";
import { fetchTransfersForBranch } from "@/services/transfersService";
import type { TransferRow } from "@/services/transfersService";
import { useHasPermission } from "@/store/hooks";
import type { Branch, BranchHours } from "@/types/database";

export const Route = createFileRoute("/_main/Branches/$branchId")({
  beforeLoad: () => requirePermission("branches.read"),
  component: BranchPage,
});

// Everything the page shows, loaded together.
interface BranchPageData {
  branch: Branch;
  hours: BranchHours[];
  managerName: string;
  pickups: BranchBooking[];
  returns: BranchBooking[];
  cars: BranchCar[];
  transfers: TransferRow[];
}

function BranchPage() {
  const { branchId } = Route.useParams();
  const canEdit = useHasPermission("branches.write");
  const canMoveCars = useHasPermission("cars.write");
  const canReadBookings = useHasPermission("bookings.read");
  const canReadCars = useHasPermission("cars.read");
  const canReadAdmins = useHasPermission("admins.read");
  const canReadStaff = useHasPermission("staff.read");

  const [data, setData] = useState<BranchPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [openBranches, setOpenBranches] = useState<Branch[]>([]);

  // Adding 1 loads the page again (after an edit or a transfer step).
  const [reloadCount, setReloadCount] = useState(0);

  function reloadPage() {
    setReloadCount((count) => count + 1);
  }

  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Only ask for what this admin is allowed to see.
        let pickupsRequest: Promise<BranchBooking[]> = Promise.resolve([]);
        let returnsRequest: Promise<BranchBooking[]> = Promise.resolve([]);
        if (canReadBookings) {
          pickupsRequest = fetchPickupsDue(branchId);
          returnsRequest = fetchReturnsDue(branchId);
        }
        let carsRequest: Promise<BranchCar[]> = Promise.resolve([]);
        let transfersRequest: Promise<TransferRow[]> = Promise.resolve([]);
        if (canReadCars) {
          carsRequest = fetchCarsAtBranch(branchId);
          transfersRequest = fetchTransfersForBranch(branchId);
        }
        let adminsRequest: Promise<AdminChoice[]> = Promise.resolve([]);
        if (canReadAdmins) {
          adminsRequest = fetchAdminChoices();
        }

        // Start every request at the same time and wait for all of them.
        const [branch, hours, pickups, returns, cars, transfers, admins] = await Promise.all([
          fetchBranchById(branchId),
          fetchBranchHours(branchId),
          pickupsRequest,
          returnsRequest,
          carsRequest,
          transfersRequest,
          adminsRequest,
        ]);
        if (cancelled) {
          return;
        }
        if (branch === null) {
          setErrorMessage("This branch doesn't exist, or you can't see it.");
          return;
        }

        let managerName = "No manager";
        if (branch.manager_id !== null) {
          managerName = "Set (you can't see admins)";
          const manager = admins.find((admin) => admin.id === branch.manager_id);
          if (manager !== undefined) {
            managerName = manager.full_name;
          }
        }

        setData({
          branch: branch,
          hours: hours,
          managerName: managerName,
          pickups: pickups,
          returns: returns,
          cars: cars,
          transfers: transfers,
        });
        setErrorMessage("");
      } catch (error) {
        if (cancelled) {
          return;
        }
        setErrorMessage(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    }

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [branchId, canReadBookings, canReadCars, canReadAdmins, reloadCount]);

  // The "move a car" pop-up needs the other branches.
  useEffect(() => {
    if (!canMoveCars) {
      return;
    }
    fetchOpenBranches()
      .then(setOpenBranches)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, [canMoveCars]);

  if (loading && data === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || data === null) {
    return <PageHeader title="Branch not found" description={errorMessage} />;
  }

  const { branch } = data;

  let status = "closed";
  if (branch.is_active) {
    status = "active";
  }
  let parking = "Not recorded";
  if (branch.parking_spaces !== null) {
    parking = `${data.cars.length} of ${branch.parking_spaces} spaces used`;
  }
  let afterHours = "No";
  if (branch.after_hours_return) {
    afterHours = "Yes (key drop box)";
  }

  // Cars that can be moved: here, not inactive, not already moving.
  const movableCars = data.cars.filter((car) => {
    if (car.status === "inactive") {
      return false;
    }
    return !data.transfers.some(
      (transfer) =>
        transfer.car_id === car.id &&
        (transfer.status === "planned" || transfer.status === "in_transit"),
    );
  });

  let planTransfer: (() => void) | null = null;
  if (branch.is_active && branch.deleted_at === null) {
    planTransfer = () => setTransferOpen(true);
  }

  return (
    <>
      <PageHeader
        title={branch.name}
        description={`${branch.address}, ${branch.city}`}
        actions={
          canEdit && (
            <Button variant="outline" onClick={() => setFormOpen(true)}>
              Edit
            </Button>
          )
        }
      />
      <ArchivedNotice deletedAt={branch.deleted_at} />

      <InfoCard title="Branch">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={status} />
          </DetailItem>
          <DetailItem label="Manager">{data.managerName}</DetailItem>
          <DetailItem label="Phone">{showValue(branch.phone)}</DetailItem>
          <DetailItem label="Email">{showValue(branch.email)}</DetailItem>
          <DetailItem label="Parking">{parking}</DetailItem>
          <DetailItem label="After-hours returns">{afterHours}</DetailItem>
          <DetailItem label="One-way fee">
            {formatMoney(branch.one_way_fee)}
            <span className="block text-xs text-muted-foreground">
              When a car from another branch is returned here
            </span>
          </DetailItem>
          <DetailItem label="Last updated">{formatDateTime(branch.updated_at)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard
        title="Opening hours"
        actions={
          canEdit && (
            <Button size="sm" variant="outline" onClick={() => setHoursOpen(true)}>
              Set hours
            </Button>
          )
        }
      >
        <OpeningHours hours={data.hours} note={branch.opening_hours} />
      </InfoCard>

      {canReadBookings && (
        <div className="grid gap-4 xl:grid-cols-2">
          <InfoCard title="Pickups due today">
            <BranchBookingsTable
              bookings={data.pickups}
              timeField="pickup_at"
              emptyMessage="No cars to hand over today."
            />
          </InfoCard>
          <InfoCard title="Returns due today">
            <BranchBookingsTable
              bookings={data.returns}
              timeField="return_at"
              emptyMessage="No cars due back today."
            />
          </InfoCard>
        </div>
      )}

      {canReadStaff && (
        <BranchStaffCard
          branchId={branch.id}
          canAdd={branch.is_active && branch.deleted_at === null}
        />
      )}

      {canReadCars && (
        <>
          <InfoCard title={`Cars at this branch (${data.cars.length})`}>
            <BranchCarsTable cars={data.cars} />
          </InfoCard>
          <BranchTransfersCard
            branchId={branch.id}
            transfers={data.transfers}
            onPlan={planTransfer}
            onChanged={reloadPage}
          />
        </>
      )}

      {canEdit && formOpen && (
        <BranchFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          branch={branch}
          onSaved={reloadPage}
        />
      )}
      {canEdit && hoursOpen && (
        <BranchHoursDialog
          open={hoursOpen}
          onOpenChange={setHoursOpen}
          branchId={branch.id}
          hours={data.hours}
          onSaved={reloadPage}
        />
      )}
      {canMoveCars && transferOpen && (
        <PlanTransferDialog
          open={transferOpen}
          onOpenChange={setTransferOpen}
          branch={branch}
          cars={movableCars}
          branches={openBranches}
          onSaved={reloadPage}
        />
      )}
    </>
  );
}

// ----- Opening hours: one line per weekday, today in bold -----

interface OpeningHoursProps {
  hours: BranchHours[];
  // The old free-text hours, shown when no hours are set.
  note: string | null;
}

function OpeningHours({ hours, note }: OpeningHoursProps) {
  if (hours.length === 0) {
    let text = "No opening hours set, so bookings get no opening-hours warnings.";
    if (note !== null) {
      text = `${note} (as text only: set the hours so the booking form can warn about them).`;
    }
    return <p className="text-sm text-muted-foreground">{text}</p>;
  }

  // dayjs: 0 = Sunday ... 6 = Saturday. Ours: 1 = Monday ... 7 = Sunday.
  let today: number = dayjs().day();
  if (today === 0) {
    today = 7;
  }

  return (
    <dl className="grid max-w-sm grid-cols-[8rem_1fr] gap-y-1 text-sm">
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = hours.find((item) => item.weekday === weekday);
        let className = "text-muted-foreground";
        if (weekday === today) {
          className = "font-medium text-foreground";
        }
        return (
          <div key={weekday} className="contents">
            <dt className={className}>{WEEKDAY_NAMES[weekday]}</dt>
            <dd className={className}>{describeDayHours(day)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

// ----- Today's pickups or returns -----

interface BranchBookingsTableProps {
  bookings: BranchBooking[];
  timeField: "pickup_at" | "return_at";
  emptyMessage: string;
}

function BranchBookingsTable({ bookings, timeField, emptyMessage }: BranchBookingsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Booking</TableHead>
          <TableHead>Customer and car</TableHead>
          <TableHead>Due</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bookings.length === 0 && <TableMessageRow columns={3} message={emptyMessage} />}
        {bookings.map((booking) => {
          let customer = "Unknown customer";
          if (booking.customer !== null) {
            customer = booking.customer.full_name;
          }
          let plate = "No car";
          if (booking.car !== null) {
            plate = booking.car.plate_number;
          }
          const dueAt = booking[timeField];
          // Past the due time: the pickup was missed or the car is late.
          let dueClass = "text-muted-foreground";
          let lateNote = "";
          if (dayjs(dueAt).isBefore(dayjs())) {
            dueClass = "text-red-600 dark:text-red-400";
            lateNote = "Overdue";
          }
          return (
            <TableRow key={booking.id}>
              <TableCell>
                <Link
                  to="/Bookings/$bookingId"
                  params={{ bookingId: booking.id }}
                  className="font-medium hover:underline"
                >
                  {booking.booking_number}
                </Link>
              </TableCell>
              <TableCell className="whitespace-normal">
                <div>{customer}</div>
                <div className="text-xs text-muted-foreground">{plate}</div>
              </TableCell>
              <TableCell className={`whitespace-normal ${dueClass}`}>
                <div>{formatDateTime(dueAt)}</div>
                {lateNote !== "" && <div className="text-xs font-medium">{lateNote}</div>}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

// ----- Cars that live at the branch -----

function BranchCarsTable({ cars }: { cars: BranchCar[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Plate</TableHead>
          <TableHead>Car</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cars.length === 0 && (
          <TableMessageRow columns={3} message="No cars live at this branch." />
        )}
        {cars.map((car) => (
          <TableRow key={car.id}>
            <TableCell>
              <Link
                to="/Cars/$carId"
                params={{ carId: car.id }}
                className="font-medium hover:underline"
              >
                {car.plate_number}
              </Link>
            </TableCell>
            <TableCell>
              {car.make} {car.model}
            </TableCell>
            <TableCell>
              <StatusBadge value={car.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
