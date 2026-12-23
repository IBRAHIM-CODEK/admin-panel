// ---------------------------------------------------------------------
// User details page: profile, verification history and complaints.
// Admins with "users.write" can edit or delete the user here.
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
import { UserFormDialog } from "@/features/users/UserFormDialog";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, formatDateTime, formatLabel, showValue } from "@/lib/format";
import { useHasPermission } from "@/store/hooks";
import {
  deleteUser,
  fetchComplaintsByUser,
  fetchUserById,
  fetchVerificationsForUser,
} from "@/services/usersService";
import type { UserComplaint } from "@/services/usersService";
import type { AppUser, VerificationRequest } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Users/$userId")({
  beforeLoad: () => requirePermission("users.read"),
  component: UserDetailsPage,
});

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

  const [user, setUser] = useState<AppUser | null>(null);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [complaints, setComplaints] = useState<UserComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  // Load the user and their related rows when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        // Start every request at the same time and wait for all of them,
        // instead of waiting for each one before starting the next.
        const [loadedUser, loadedVerifications, loadedComplaints] = await Promise.all([
          fetchUserById(userId),
          fetchVerificationsForUser(userId),
          fetchComplaintsByUser(userId),
        ]);
        if (cancelled) {
          return;
        }
        setUser(loadedUser);
        setVerifications(loadedVerifications);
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
  }, [userId]);

  async function handleDelete() {
    try {
      await deleteUser(userId);
      toast.success("User deleted");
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
                description="This removes the user, their verification requests and notifications. Complaints they made are kept. This cannot be undone."
                confirmLabel="Delete user"
                destructive
                onConfirm={handleDelete}
              />
            </>
          )
        }
      />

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
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Verification history">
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

      <InfoCard title="Recent complaints">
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
    </>
  );
}
