// ---------------------------------------------------------------------
// Driver details page: driver info, licence, assigned car, latest
// location and recent complaints about this driver.
// Admins with "drivers.write" can edit or delete the driver here.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { formatSpeed } from "@/features/cars/locationText";
import { DriverFormDialog } from "@/features/drivers/DriverFormDialog";
import { isLicenceExpired } from "@/features/drivers/driverOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, formatDateTime, mapLink, showValue } from "@/lib/format";
import { useHasPermission } from "@/Redux/hooks";
import {
  deleteDriver,
  fetchComplaintsForDriver,
  fetchDriverById,
  fetchLatestLocationForDriver,
} from "@/services/driversService";
import type { DriverWithCar } from "@/services/driversService";
import type { Complaint, DriverLatestLocation } from "@/types/database";

export const Route = createFileRoute("/_main/Drivers/$driverId")({
  component: DriverDetailsPage,
});

function DriverDetailsPage() {
  const { driverId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("drivers.write");

  const [driver, setDriver] = useState<DriverWithCar | null>(null);
  const [location, setLocation] = useState<DriverLatestLocation | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  // Load the driver and their related rows when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Start every request at the same time and wait for all of them,
        // instead of waiting for each one before starting the next.
        const [loadedDriver, loadedLocation, loadedComplaints] = await Promise.all([
          fetchDriverById(driverId),
          fetchLatestLocationForDriver(driverId),
          fetchComplaintsForDriver(driverId),
        ]);
        if (cancelled) {
          return;
        }
        setDriver(loadedDriver);
        setLocation(loadedLocation);
        setComplaints(loadedComplaints);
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
  }, [driverId]);

  async function handleDelete() {
    try {
      await deleteDriver(driverId);
      toast.success("Driver deleted");
      await navigate({ to: "/Drivers" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Loading and error states ---
  if (loading && driver === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || driver === null) {
    return <PageHeader title="Driver not found" description={errorMessage} />;
  }

  const licenceExpired = isLicenceExpired(driver.license_expiry);

  // --- The page ---
  return (
    <>
      <PageHeader
        title={driver.full_name}
        description={driver.email}
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Delete"
                title="Delete this driver?"
                description="This removes the driver, their GPS history and complaints about them. Their car is kept. This cannot be undone."
                confirmLabel="Delete driver"
                destructive
                onConfirm={handleDelete}
              />
            </>
          )
        }
      />

      <InfoCard title="Driver">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={driver.status} />
          </DetailItem>
          <DetailItem label="Phone">{driver.phone}</DetailItem>
          <DetailItem label="Rating">{showValue(driver.rating)}</DetailItem>
          <DetailItem label="Licence number">{driver.license_number}</DetailItem>
          <DetailItem label="Licence expiry">
            <span className="flex items-center gap-2">
              {formatDate(driver.license_expiry)}
              {licenceExpired && <Badge variant="destructive">Expired</Badge>}
            </span>
          </DetailItem>
          <DetailItem label="Assigned car">
            {driver.car_id !== null && driver.car !== null && (
              <Link
                to="/Cars/$carId"
                params={{ carId: driver.car_id }}
                className="font-medium hover:underline"
              >
                {driver.car.plate_number}
              </Link>
            )}
            {driver.car_id === null && "No car"}
          </DetailItem>
          <DetailItem label="Joined">{formatDateTime(driver.created_at)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(driver.updated_at)}</DetailItem>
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
              <TableMessageRow columns={5} message="No complaints about this driver." />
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

      <DriverFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        driver={driver}
        onSaved={(savedDriver) => setDriver(savedDriver)}
      />
    </>
  );
}
