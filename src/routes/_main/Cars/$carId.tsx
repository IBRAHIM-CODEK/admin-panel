// ---------------------------------------------------------------------
// Car details page: vehicle info, rental details, latest location,
// recent bookings, recent complaints and recent questions about this car.
// Admins with "cars.write" can edit or delete the car here.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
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
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { CarFormDialog } from "@/features/cars/CarFormDialog";
import { ExpiryDate } from "@/features/cars/ExpiryDate";
import { getCategoryLabel } from "@/features/cars/carOptions";
import { getErrorMessage } from "@/lib/errors";
import {
  formatDate,
  formatDateTime,
  formatLabel,
  formatMoney,
  formatSpeed,
  mapLink,
  showValue,
} from "@/lib/format";
import { useHasPermission } from "@/store/hooks";
import {
  deleteCar,
  fetchCarById,
  fetchComplaintsForCar,
  fetchLatestLocationForCar,
  fetchQueriesForCar,
} from "@/services/carsService";
import { fetchBranchById } from "@/services/branchesService";
import { fetchBookingsForCar } from "@/services/bookingsService";
import { CarMaintenanceCard } from "@/features/maintenance/CarMaintenanceCard";
import { CarStatusMenu } from "@/features/cars/CarStatusMenu";
import type { BookingRow } from "@/services/bookingsService";
import type { Branch, Car, CarLatestLocation, CarQuery, Complaint } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Cars/$carId")({
  beforeLoad: () => requirePermission("cars.read"),
  component: CarDetailsPage,
});

// Bookings are kept for the records, so the database refuses to delete
// a car that has any. This is what we tell the admin instead.
const CAR_HAS_BOOKINGS_MESSAGE =
  "Cars with bookings can't be deleted — set the status to Inactive instead.";

// The database's message for a refused delete is technical, e.g.
// 'violates foreign key constraint "bookings_car_id_fkey"'. Say it plainly.
function explainDeleteError(error: unknown): string {
  const message = getErrorMessage(error);
  if (message.includes("foreign key") && message.includes("bookings")) {
    return CAR_HAS_BOOKINGS_MESSAGE;
  }
  return message;
}

function CarDetailsPage() {
  const { carId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("cars.write");
  const canReadBookings = useHasPermission("bookings.read");
  const canReadMaintenance = useHasPermission("maintenance.read");

  const [car, setCar] = useState<Car | null>(null);
  // The car's home branch, or null if it has none.
  const [branch, setBranch] = useState<Branch | null>(null);
  const [location, setLocation] = useState<CarLatestLocation | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [queries, setQueries] = useState<CarQuery[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  // Load the car and its related rows when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Bookings are only asked for if the admin may read them.
        let bookingsRequest: Promise<BookingRow[]> = Promise.resolve([]);
        if (canReadBookings) {
          bookingsRequest = fetchBookingsForCar(carId);
        }

        // Start every request at the same time and wait for all of them,
        // instead of waiting for each one before starting the next.
        const [loadedCar, loadedLocation, loadedComplaints, loadedQueries, loadedBookings] =
          await Promise.all([
            fetchCarById(carId),
            fetchLatestLocationForCar(carId),
            fetchComplaintsForCar(carId),
            fetchQueriesForCar(carId),
            bookingsRequest,
          ]);
        // The branch needs the car's branch_id, so it loads after the car.
        let loadedBranch: Branch | null = null;
        if (loadedCar.branch_id !== null) {
          loadedBranch = await fetchBranchById(loadedCar.branch_id);
        }
        if (cancelled) {
          return;
        }
        setCar(loadedCar);
        setBranch(loadedBranch);
        setLocation(loadedLocation);
        setComplaints(loadedComplaints);
        setQueries(loadedQueries);
        setBookings(loadedBookings);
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
  }, [carId, canReadBookings]);

  // Maintenance can change the car's status and odometer, so load it again.
  async function reloadCar() {
    try {
      setCar(await fetchCarById(carId));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // After an edit, show the saved car and load its (maybe new) branch.
  async function showSavedCar(savedCar: Car) {
    setCar(savedCar);
    if (savedCar.branch_id === null) {
      setBranch(null);
      return;
    }
    try {
      setBranch(await fetchBranchById(savedCar.branch_id));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleDelete(reason: string) {
    try {
      await deleteCar(carId, reason);
      toast.success("Car deleted");
      await navigate({ to: "/Cars" });
    } catch (error) {
      toast.error(explainDeleteError(error));
    }
  }

  // --- Loading and error states ---
  if (loading && car === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || car === null) {
    return <PageHeader title="Car not found" description={errorMessage} />;
  }

  let branchName = "No home branch";
  if (branch !== null) {
    branchName = branch.name;
  }

  let photo = <span className="text-muted-foreground">No photo</span>;
  if (car.image_url !== null) {
    photo = (
      <a href={car.image_url} target="_blank" rel="noreferrer" className="underline">
        Open photo
      </a>
    );
  }

  // --- The page ---
  return (
    <>
      <PageHeader
        title={car.plate_number}
        description={`${car.make} ${car.model} · ${car.year}`}
        actions={
          canEdit && (
            <>
              <CarStatusMenu
                carId={car.id}
                plateNumber={car.plate_number}
                status={car.status}
                onChanged={() => void reloadCar()}
              />
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Delete"
                title="Delete this car?"
                description={`This removes the car, its GPS history and its complaints. This cannot be undone. ${CAR_HAS_BOOKINGS_MESSAGE}`}
                confirmLabel="Delete car"
                destructive
                onConfirm={handleDelete}
              />
            </>
          )
        }
      />

      <InfoCard title="Vehicle">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={car.status} />
          </DetailItem>
          <DetailItem label="Make and model">
            {car.make} {car.model}
          </DetailItem>
          <DetailItem label="Year">{car.year}</DetailItem>
          <DetailItem label="Colour">{showValue(car.color)}</DetailItem>
          <DetailItem label="Seats">{car.seats}</DetailItem>
          <DetailItem label="VIN">{showValue(car.vin)}</DetailItem>
          <DetailItem label="Added">{formatDateTime(car.created_at)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(car.updated_at)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Rental">
        <DetailGrid>
          <DetailItem label="Category">{getCategoryLabel(car.category)}</DetailItem>
          <DetailItem label="Price per day">{formatMoney(car.daily_rate)}</DetailItem>
          <DetailItem label="Home branch">{branchName}</DetailItem>
          <DetailItem label="Gearbox">{formatLabel(car.transmission)}</DetailItem>
          <DetailItem label="Fuel">{formatLabel(car.fuel_type)}</DetailItem>
          <DetailItem label="Odometer">{car.odometer_km.toLocaleString("en-AU")} km</DetailItem>
          <DetailItem label="Registration expires">
            <ExpiryDate day={car.registration_expiry} />
          </DetailItem>
          <DetailItem label="Insurance expires">
            <ExpiryDate day={car.insurance_expiry} />
          </DetailItem>
          <DetailItem label="Photo">{photo}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Latest location">
        {location === null && (
          <p className="text-sm text-muted-foreground">No GPS points recorded yet.</p>
        )}
        {location !== null && (
          <DetailGrid>
            <DetailItem label="Coordinates">
              <a
                href={mapLink(location.latitude, location.longitude)}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                {location.latitude}, {location.longitude}
              </a>
            </DetailItem>
            <DetailItem label="Speed">{formatSpeed(location.speed_kmh)}</DetailItem>
            <DetailItem label="Recorded">{formatDateTime(location.recorded_at)}</DetailItem>
          </DetailGrid>
        )}
      </InfoCard>

      {canReadBookings && <RecentBookingsCard bookings={bookings} />}

      {canReadMaintenance && <CarMaintenanceCard carId={car.id} onSaved={() => void reloadCar()} />}

      <InfoCard title="Recent complaints">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {complaints.length === 0 && (
              <TableMessageRow columns={5} message="No complaints about this car." />
            )}
            {complaints.map((complaint) => (
              <LinkRow key={complaint.id} href={`/Complaints/${complaint.id}`}>
                <TableCell className="font-medium">
                  <Link
                    to="/Complaints/$complaintId"
                    params={{ complaintId: complaint.id }}
                    className="group-hover/row:underline"
                  >
                    {complaint.title}
                  </Link>
                </TableCell>
                <TableCell>
                  <StatusBadge value={complaint.priority} />
                </TableCell>
                <TableCell>
                  <StatusBadge value={complaint.status} />
                </TableCell>
                <TableCell>{formatDate(complaint.created_at)}</TableCell>
              </LinkRow>
            ))}
          </TableBody>
        </Table>
      </InfoCard>

      <InfoCard title="Recent queries">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Asked</TableHead>
              <TableHead>Answered</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queries.length === 0 && (
              <TableMessageRow columns={4} message="No questions about this car." />
            )}
            {queries.map((query) => (
              <TableRow key={query.id}>
                <TableCell className="font-medium">{query.subject}</TableCell>
                <TableCell>
                  <StatusBadge value={query.status} />
                </TableCell>
                <TableCell>{formatDate(query.created_at)}</TableCell>
                <TableCell>{formatDate(query.answered_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </InfoCard>

      <CarFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        car={car}
        onSaved={(savedCar) => void showSavedCar(savedCar)}
      />
    </>
  );
}

// The customer's name, or "—" when it can't be read.
function getCustomerName(booking: BookingRow): string {
  if (booking.customer !== null) {
    return booking.customer.full_name;
  }
  return "—";
}

interface RecentBookingsCardProps {
  bookings: BookingRow[];
}

// The newest bookings of this car. Click a row to open the booking.
function RecentBookingsCard({ bookings }: RecentBookingsCardProps) {
  return (
    <InfoCard title="Recent bookings">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Booking</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Pickup</TableHead>
            <TableHead>Return</TableHead>
            <TableHead>Status</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.length === 0 && (
            <TableMessageRow columns={6} message="This car has not been booked yet." />
          )}
          {bookings.map((booking) => (
            <LinkRow key={booking.id} href={`/Bookings/${booking.id}`}>
              <TableCell className="font-medium">
                <Link
                  to="/Bookings/$bookingId"
                  params={{ bookingId: booking.id }}
                  className="group-hover/row:underline"
                >
                  {booking.booking_number}
                </Link>
              </TableCell>
              <TableCell>{getCustomerName(booking)}</TableCell>
              <TableCell>{formatDate(booking.pickup_at)}</TableCell>
              <TableCell>{formatDate(booking.return_at)}</TableCell>
              <TableCell>
                <StatusBadge value={booking.status} />
              </TableCell>
            </LinkRow>
          ))}
        </TableBody>
      </Table>
    </InfoCard>
  );
}
