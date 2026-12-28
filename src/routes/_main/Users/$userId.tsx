// ---------------------------------------------------------------------
// User details page: profile, bookings, verification history and
// complaints.
// Admins with "users.write" can edit or delete the user here.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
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
import { ArchivedNotice } from "@/components/shared/ArchivedNotice";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { UserFormDialog } from "@/features/users/UserFormDialog";
import { BookingFormDialog } from "@/features/bookings/BookingFormDialog";
import { RaiseComplaintDialog } from "@/features/complaints/RaiseComplaintDialog";
import { AddVerificationRequestDialog } from "@/features/verification/AddVerificationRequestDialog";
import { getErrorMessage } from "@/lib/errors";
import dayjs from "dayjs";
import { formatDate, formatDateTime, formatDay, formatLabel, showValue } from "@/lib/format";
import { useHasPermission } from "@/store/hooks";
import {
  deleteUser,
  fetchComplaintsByUser,
  fetchUserById,
  fetchDevicesForUser,
  fetchVerificationsForUser,
} from "@/services/usersService";
import type { UserComplaint } from "@/services/usersService";
import { fetchBookingsForUser } from "@/services/bookingsService";
import type { BookingRow } from "@/services/bookingsService";
import type { AppUser, UserDevice, VerificationRequest } from "@/types/database";
import { platformLabel } from "@/features/notifications/notificationOptions";
import { requirePermission } from "@/lib/routeGuards";
import { ExpiryDate } from "@/features/cars/ExpiryDate";
import { WebsiteCard } from "@/features/website/WebsiteCard";
import { businessToday } from "@/lib/businessTime";

export const Route = createFileRoute("/_main/Users/$userId")({
  beforeLoad: () => requirePermission("users.read"),
  component: UserDetailsPage,
});

// Bookings are kept for the records, so the database refuses to delete
// a user who has any. This is what we tell the admin instead.
// "Delete" moves the customer to the Archive (nothing is deleted for good).
const DELETE_USER_DESCRIPTION =
  "The customer moves to the Archive: they leave every list and can't be booked for or use " +
  "the app. Their bookings, payments, complaints and documents are kept. A customer with a " +
  "booking that isn't finished can't be deleted. An admin with archive access can restore it from the Archive page.";

// The plate of the car the complaint is about, or "—" if there is none.
function getCarPlate(complaint: UserComplaint): string {
  if (complaint.car !== null) {
    return complaint.car.plate_number;
  }
  return "—";
}

function UserDetailsPage() {
  const { userId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("users.write");
  const canReadBookings = useHasPermission("bookings.read");
  const canAddBookings = useHasPermission("bookings.write");
  const canAddVerification = useHasPermission("verification.review");
  const canRaiseComplaints = useHasPermission("complaints.write");

  const [user, setUser] = useState<AppUser | null>(null);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [complaints, setComplaints] = useState<UserComplaint[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  // Which "do it for the customer" pop-up is open ("" = none).
  const [openForm, setOpenForm] = useState<"" | "verification" | "complaint" | "booking">("");
  // Goes up by one to load the page's data again (after adding something).
  const [reloadCount, setReloadCount] = useState(0);

  // Load the user and their related rows when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Bookings are only asked for if the admin may read them.
        let bookingsRequest: Promise<BookingRow[]> = Promise.resolve([]);
        if (canReadBookings) {
          bookingsRequest = fetchBookingsForUser(userId);
        }

        // Start every request at the same time and wait for all of them,
        // instead of waiting for each one before starting the next.
        const [loadedUser, loadedVerifications, loadedComplaints, loadedBookings, loadedDevices] =
          await Promise.all([
            fetchUserById(userId),
            fetchVerificationsForUser(userId),
            fetchComplaintsByUser(userId),
            bookingsRequest,
            fetchDevicesForUser(userId),
          ]);
        if (cancelled) {
          return;
        }
        setUser(loadedUser);
        setVerifications(loadedVerifications);
        setComplaints(loadedComplaints);
        setBookings(loadedBookings);
        setDevices(loadedDevices);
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
  }, [userId, canReadBookings, reloadCount]);

  function reloadPage() {
    setReloadCount(reloadCount + 1);
  }

  // Closing a pop-up sets openForm back to "".
  function handleFormOpenChange(open: boolean) {
    if (!open) {
      setOpenForm("");
    }
  }

  async function handleDelete(reason: string) {
    try {
      await deleteUser(userId, reason);
      toast.success("Customer moved to the Archive");
      await navigate({ to: "/Users" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Loading and error states ---
  if (loading && user === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || user === null) {
    return <PageHeader title="User not found" description={errorMessage} />;
  }

  // "12 Mar 1990 (age 36)"
  let dateOfBirth = "Not entered";
  if (user.date_of_birth !== null) {
    const age = dayjs(businessToday()).diff(dayjs(user.date_of_birth), "year");
    dateOfBirth = `${formatDay(user.date_of_birth, "long")} (age ${age})`;
  }

  // --- The page ---
  return (
    <>
      <PageHeader
        title={user.full_name}
        description={user.email}
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Delete"
                title="Delete this user?"
                description={DELETE_USER_DESCRIPTION}
                confirmLabel="Delete user"
                destructive
                onConfirm={(reason) => handleDelete(reason)}
              />
            </>
          )
        }
      />
      <ArchivedNotice deletedAt={user.deleted_at} />

      <InfoCard title="Profile">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={user.status} />
          </DetailItem>
          <DetailItem label="Verification">
            <StatusBadge value={user.verification_status} />
          </DetailItem>
          <DetailItem label="Phone">{showValue(user.phone)}</DetailItem>
          <DetailItem label="City">{showValue(user.city)}</DetailItem>
          <DetailItem label="Joined">{formatDateTime(user.created_at)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(user.updated_at)}</DetailItem>
          <DetailItem label="User id">
            <span className="font-mono text-xs break-all">{user.id}</span>
          </DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Driver licence">
        <DetailGrid>
          <DetailItem label="Licence number">{showValue(user.licence_number)}</DetailItem>
          <DetailItem label="Issued in">{showValue(user.licence_state)}</DetailItem>
          <DetailItem label="Expires">
            <ExpiryDate day={user.licence_expiry} />
          </DetailItem>
          <DetailItem label="Date of birth">{dateOfBirth}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <WebsiteCard userId={user.id} status={user.status} />

      <InfoCard title="Customer app">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Phone</TableHead>
              <TableHead>App version</TableHead>
              <TableHead>Last opened</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devices.length === 0 && (
              <TableMessageRow columns={3} message="This user hasn't opened the app yet." />
            )}
            {devices.map((device) => (
              <TableRow key={device.id}>
                <TableCell>{platformLabel(device.platform)}</TableCell>
                <TableCell className="font-mono">{device.app_version}</TableCell>
                <TableCell>{formatDateTime(device.last_seen_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </InfoCard>

      {canReadBookings && (
        <BookingsCard
          bookings={bookings}
          actions={
            canAddBookings &&
            user.status === "active" && (
              <Button variant="outline" size="sm" onClick={() => setOpenForm("booking")}>
                New booking
              </Button>
            )
          }
        />
      )}

      <InfoCard
        title="Verification history"
        actions={
          canAddVerification && (
            <Button variant="outline" size="sm" onClick={() => setOpenForm("verification")}>
              Add request
            </Button>
          )
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Document</TableHead>
              <TableHead>Number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Reviewed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {verifications.length === 0 && (
              <TableMessageRow columns={5} message="No verification requests yet." />
            )}
            {verifications.map((request) => (
              <TableRow key={request.id}>
                <TableCell>{formatLabel(request.document_type)}</TableCell>
                <TableCell>{request.document_number}</TableCell>
                <TableCell>
                  <StatusBadge value={request.status} />
                </TableCell>
                <TableCell>{formatDate(request.created_at)}</TableCell>
                <TableCell>{formatDate(request.reviewed_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </InfoCard>

      <InfoCard
        title="Recent complaints"
        actions={
          canRaiseComplaints && (
            <Button variant="outline" size="sm" onClick={() => setOpenForm("complaint")}>
              Raise complaint
            </Button>
          )
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {complaints.length === 0 && (
              <TableMessageRow columns={6} message="This user has not made any complaints." />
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
                <TableCell>{getCarPlate(complaint)}</TableCell>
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

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        user={user}
        onSaved={(savedUser) => setUser(savedUser)}
      />

      {/* Things a customer can do in the app, done here for them */}
      <AddVerificationRequestDialog
        open={openForm === "verification"}
        onOpenChange={handleFormOpenChange}
        userId={user.id}
        onSaved={reloadPage}
      />
      <RaiseComplaintDialog
        open={openForm === "complaint"}
        onOpenChange={handleFormOpenChange}
        userId={user.id}
        onSaved={reloadPage}
      />
      <BookingFormDialog
        open={openForm === "booking"}
        onOpenChange={handleFormOpenChange}
        booking={null}
        customerId={user.id}
        onSaved={reloadPage}
      />
    </>
  );
}

// The plate of the booked car, or "—" when it can't be read.
function getBookingCarPlate(booking: BookingRow): string {
  if (booking.car !== null) {
    return booking.car.plate_number;
  }
  return "—";
}

interface BookingsCardProps {
  bookings: BookingRow[];
  // Buttons shown next to the heading.
  actions?: ReactNode;
}

// This user's newest bookings. Click a row to open the booking.
function BookingsCard({ bookings, actions }: BookingsCardProps) {
  return (
    <InfoCard title="Bookings" actions={actions}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Booking</TableHead>
            <TableHead>Car</TableHead>
            <TableHead>Pickup</TableHead>
            <TableHead>Return</TableHead>
            <TableHead>Status</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.length === 0 && (
            <TableMessageRow columns={6} message="This user has not made any bookings." />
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
              <TableCell>{getBookingCarPlate(booking)}</TableCell>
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
