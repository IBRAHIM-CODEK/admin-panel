// ---------------------------------------------------------------------
// Complaint details page (used for both car and driver complaints).
// Admins with "complaints.write" can update or delete the complaint here.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/TableCard";
import { ComplaintUpdateForm } from "@/features/complaints/ComplaintUpdateForm";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel, showValue } from "@/lib/format";
import { useHasPermission } from "@/Redux/hooks";
import { deleteComplaint, fetchComplaintById } from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";

export const Route = createFileRoute("/_main/Complaints/$complaintId")({
  component: ComplaintDetailsPage,
});

function ComplaintDetailsPage() {
  const { complaintId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("complaints.write");

  const [complaint, setComplaint] = useState<ComplaintRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Load the complaint when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        const loadedComplaint = await fetchComplaintById(complaintId);
        if (cancelled) {
          return;
        }
        setComplaint(loadedComplaint);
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
  }, [complaintId]);

  async function handleDelete() {
    if (complaint === null) {
      return;
    }
    try {
      await deleteComplaint(complaint.id);
      toast.success("Complaint deleted");
      // Go back to the list this complaint belongs to.
      if (complaint.subject_type === "car") {
        await navigate({ to: "/Cars/Complaints" });
      } else {
        await navigate({ to: "/Drivers/Complaints" });
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Loading and error states ---
  if (loading && complaint === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || complaint === null) {
    return <PageHeader title="Complaint not found" description={errorMessage} />;
  }

  // --- Values to show ---

  // The car plate or driver name this complaint is about.
  let subjectLabel = "Car";
  let subjectName = <span>—</span>;
  if (complaint.subject_type === "car" && complaint.car !== null && complaint.car_id !== null) {
    subjectName = (
      <Link to="/Cars/$carId" params={{ carId: complaint.car_id }} className="hover:underline">
        {complaint.car.plate_number}
      </Link>
    );
  }
  if (complaint.subject_type === "driver") {
    subjectLabel = "Driver";
    if (complaint.driver !== null && complaint.driver_id !== null) {
      subjectName = (
        <Link
          to="/Drivers/$driverId"
          params={{ driverId: complaint.driver_id }}
          className="hover:underline"
        >
          {complaint.driver.full_name}
        </Link>
      );
    }
  }

  // The customer who made the complaint, linked to their page.
  let reporter = <span>—</span>;
  if (complaint.user !== null && complaint.user_id !== null) {
    reporter = (
      <Link to="/Users/$userId" params={{ userId: complaint.user_id }} className="hover:underline">
        {complaint.user.full_name}
      </Link>
    );
  }

  let assignedTo = "Nobody";
  if (complaint.assigned_admin !== null) {
    assignedTo = complaint.assigned_admin.email;
    if (complaint.assigned_admin.full_name !== "") {
      assignedTo = complaint.assigned_admin.full_name;
    }
  }

  let description = "No description given.";
  if (complaint.description !== "") {
    description = complaint.description;
  }

  // --- The page ---
  return (
    <>
      <PageHeader
        title={complaint.title}
        description={`${formatLabel(complaint.subject_type)} complaint`}
        actions={
          canEdit && (
            <ConfirmDialog
              triggerLabel="Delete"
              title="Delete this complaint?"
              description="The complaint and its resolution note will be removed. This cannot be undone."
              confirmLabel="Delete complaint"
              destructive
              onConfirm={handleDelete}
            />
          )
        }
      />

      <InfoCard title="Details">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={complaint.status} />
          </DetailItem>
          <DetailItem label="Priority">
            <StatusBadge value={complaint.priority} />
          </DetailItem>
          <DetailItem label={subjectLabel}>{subjectName}</DetailItem>
          <DetailItem label="Reported by">{reporter}</DetailItem>
          <DetailItem label="Assigned to">{assignedTo}</DetailItem>
          <DetailItem label="Created">{formatDateTime(complaint.created_at)}</DetailItem>
          <DetailItem label="Resolved">{formatDateTime(complaint.resolved_at)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(complaint.updated_at)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Description">
        <p className="text-sm whitespace-pre-wrap">{description}</p>
      </InfoCard>

      {canEdit && (
        <InfoCard title="Update complaint">
          <ComplaintUpdateForm
            complaint={complaint}
            onSaved={(savedComplaint) => setComplaint(savedComplaint)}
          />
        </InfoCard>
      )}

      {!canEdit && (
        <InfoCard title="Resolution note">
          <p className="text-sm whitespace-pre-wrap">{showValue(complaint.resolution_note)}</p>
        </InfoCard>
      )}
    </>
  );
}
