// ---------------------------------------------------------------------
// Car details page: vehicle info, assigned driver, latest location,
// recent complaints and recent questions about this car.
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
import { ArrowColumnHead, ClickableRow } from "@/components/shared/ClickableRow";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/TableCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { CarFormDialog } from "@/features/cars/CarFormDialog";
import { formatSpeed } from "@/features/cars/locationText";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, formatDateTime, mapLink, showValue } from "@/lib/format";
import { useHasPermission } from "@/Redux/hooks";
import {
  deleteCar,
  fetchCarById,
  fetchComplaintsForCar,
  fetchDriverForCar,
  fetchLatestLocationForCar,
  fetchQueriesForCar,
} from "@/services/carsService";
import type { Car, CarLatestLocation, CarQuery, Complaint, Driver } from "@/types/database";

export const Route = createFileRoute("/_main/Cars/$carId")({
  component: CarDetailsPage,
});

function CarDetailsPage() {
  const { carId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("cars.write");

  const [car, setCar] = useState<Car | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [location, setLocation] = useState<CarLatestLocation | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [queries, setQueries] = useState<CarQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  // Load the car and its related rows when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Start every request at the same time and wait for all of them,
        // instead of waiting for each one before starting the next.
        const [loadedCar, loadedDriver, loadedLocation, loadedComplaints, loadedQueries] =
          await Promise.all([
            fetchCarById(carId),
            fetchDriverForCar(carId),
            fetchLatestLocationForCar(carId),
            fetchComplaintsForCar(carId),
            fetchQueriesForCar(carId),
          ]);
        if (cancelled) {
          return;
        }
        setCar(loadedCar);
        setDriver(loadedDriver);
        setLocation(loadedLocation);
        setComplaints(loadedComplaints);
        setQueries(loadedQueries);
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
  }, [carId]);

  async function handleDelete() {
    try {
      await deleteCar(carId);
      toast.success("Car deleted");
      await navigate({ to: "/Cars" });
    } catch (error) {
      toast.error(getErrorMessage(error));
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

  // --- The page ---
  return (
    <>
      <PageHeader
        title={car.plate_number}
        description={`${car.make} ${car.model} · ${car.year}`}
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Delete"
                title="Delete this car?"
                description="This removes the car, its GPS history and its complaints. Its driver is kept but loses the car. This cannot be undone."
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

      <div className="grid gap-6 lg:grid-cols-2">
        <InfoCard title="Assigned driver">
          {driver === null && (
            <p className="text-sm text-muted-foreground">No driver is assigned to this car.</p>
          )}
          {driver !== null && (
            <DetailGrid>
              <DetailItem label="Name">
                <Link
                  to="/Drivers/$driverId"
                  params={{ driverId: driver.id }}
                  className="font-medium hover:underline"
                >
                  {driver.full_name}
                </Link>
              </DetailItem>
              <DetailItem label="Phone">{driver.phone}</DetailItem>
              <DetailItem label="Status">
                <StatusBadge value={driver.status} />
              </DetailItem>
            </DetailGrid>
          )}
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
      </div>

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
              <ClickableRow key={complaint.id} href={`/Complaints/${complaint.id}`}>
                <TableCell className="font-medium">
                  <Link
                    to="/Complaints/$complaintId"
                    params={{ complaintId: complaint.id }}
                    className="hover:underline"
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
              </ClickableRow>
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
        onSaved={(savedCar) => setCar(savedCar)}
      />
    </>
  );
}
