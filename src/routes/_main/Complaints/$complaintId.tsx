// ---------------------------------------------------------------------
// Complaint details page. What each admin sees depends on what they may
// do (see src/features/complaints/useComplaintAccess.ts):
//   - Triage (priority, who handles it):  complaints.write / .assign
//   - Work on it (status, resolution):    the assignee, or super admin
//   - Notify customer:                    the assignee, or super admin
//   - Activity (history and notes):       everyone who can see it
// The customer's email and phone are links, so the admin can contact
// them from their own mail or phone app.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailIcon, PhoneIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { ArchivedNotice } from "@/components/shared/ArchivedNotice";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard } from "@/components/shared/InfoCard";
import { ComplaintActivityCard } from "@/features/complaints/ComplaintActivityCard";
import { ComplaintTriageForm } from "@/features/complaints/ComplaintTriageForm";
import { ComplaintWorkForm } from "@/features/complaints/ComplaintWorkForm";
import { NotifyCustomerDialog } from "@/features/complaints/NotifyCustomerDialog";
import { useComplaintAccess } from "@/features/complaints/useComplaintAccess";
import { useComplaintStaff } from "@/features/complaints/useComplaintStaff";
import { useReloadMyWork } from "@/features/myWork/useRefreshMyWork";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, showValue } from "@/lib/format";
import {
  deleteComplaint,
  fetchComplaintById,
  FINISHED_COMPLAINT_STATUSES,
} from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";
import type { ComplaintStaff } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Complaints/$complaintId")({
  beforeLoad: () => requirePermission("complaints.read"),
  component: ComplaintDetailsPage,
});

function ComplaintDetailsPage() {
  const { complaintId } = Route.useParams();

  const [complaint, setComplaint] = useState<ComplaintRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const { staff, getStaffName } = useComplaintStaff();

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

  return (
    <ComplaintDetails
      complaint={complaint}
      staff={staff}
      getStaffName={getStaffName}
      onComplaintChange={setComplaint}
    />
  );
}

interface ComplaintDetailsProps {
  complaint: ComplaintRow;
  staff: ComplaintStaff[];
  getStaffName: (adminId: string | null) => string;
  onComplaintChange: (complaint: ComplaintRow) => void;
}

// The page once the complaint has loaded (a separate component so the
// access hook always has a complaint).
function ComplaintDetails({
  complaint,
  staff,
  getStaffName,
  onComplaintChange,
}: ComplaintDetailsProps) {
  const navigate = useNavigate();
  const reloadMyWork = useReloadMyWork();
  const access = useComplaintAccess(complaint);
  const [notifyOpen, setNotifyOpen] = useState(false);
  // Bumped after every change, so the Activity card loads again.
  const [activityReloadCount, setActivityReloadCount] = useState(0);

  function handleSaved(savedComplaint: ComplaintRow) {
    onComplaintChange(savedComplaint);
    setActivityReloadCount(activityReloadCount + 1);
    // The sidebar number may have changed.
    reloadMyWork();
  }

  async function handleDelete(reason: string) {
    try {
      await deleteComplaint(complaint.id, reason);
      toast.success("Complaint moved to the Archive");
      reloadMyWork();
      await navigate({ to: "/Cars/Complaints" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Values to show ---

  // The car this complaint is about, linked to its page.
  let carLink = <span>—</span>;
  if (complaint.car !== null) {
    carLink = (
      <Link to="/Cars/$carId" params={{ carId: complaint.car_id }} className="hover:underline">
        {complaint.car.plate_number}
      </Link>
    );
  }

  // The booking a customer complained about on the website, linked to
  // its page, with where the rental stands (e.g. Active: car is out).
  let bookingLink = <span>—</span>;
  if (complaint.booking !== null && complaint.booking_id !== null) {
    bookingLink = (
      <span className="flex flex-wrap items-center gap-2">
        <Link
          to="/Bookings/$bookingId"
          params={{ bookingId: complaint.booking_id }}
          className="hover:underline"
        >
          {complaint.booking.booking_number}
        </Link>
        <StatusBadge value={complaint.booking.status} />
      </span>
    );
  }

  // The customer who made the complaint, linked to their page.
  let reporter = <span>Staff (no customer)</span>;
  if (complaint.user !== null && complaint.user_id !== null) {
    reporter = (
      <Link to="/Users/$userId" params={{ userId: complaint.user_id }} className="hover:underline">
        {complaint.user.full_name}
      </Link>
    );
  }

  // Email and phone links open the admin's own mail or phone app.
  let contact = <span>—</span>;
  if (complaint.user !== null) {
    const emailSubject = encodeURIComponent(`About your complaint: ${complaint.title}`);
    contact = (
      <div className="flex flex-col gap-1">
        {complaint.user.email !== null && complaint.user.email !== "" && (
          <a
            href={`mailto:${complaint.user.email}?subject=${emailSubject}`}
            className="inline-flex items-center gap-1.5 hover:underline"
          >
            <MailIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
            {complaint.user.email}
          </a>
        )}
        {complaint.user.phone !== null && complaint.user.phone !== "" && (
          <a
            // Phone links can't have spaces: "+44 7700 900123" -> "+447700900123"
            href={`tel:${complaint.user.phone.replace(/\s/g, "")}`}
            className="inline-flex items-center gap-1.5 hover:underline"
          >
            <PhoneIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
            {complaint.user.phone}
          </a>
        )}
      </div>
    );
  }

  let assignedTo = getStaffName(complaint.assigned_admin_id);
  if (access.isMine) {
    assignedTo = `${assignedTo} (you)`;
  }

  let description = "No description given.";
  if (complaint.description !== "") {
    description = complaint.description;
  }

  // Why someone can't change the status, shown instead of the form.
  let notMineText = "Assign this complaint to someone so they can work on it.";
  if (complaint.assigned_admin_id !== null) {
    notMineText = `Only ${getStaffName(complaint.assigned_admin_id)}, who it is assigned to, can change the status and contact the customer.`;
  } else if (FINISHED_COMPLAINT_STATUSES.includes(complaint.status)) {
    notMineText =
      "This complaint is finished, so it isn't assigned to anyone. To reopen it, assign it to someone; they can then change the status.";
  }

  let canNotifyCustomer = false;
  if (access.canWork && complaint.user_id !== null) {
    canNotifyCustomer = true;
  }

  // --- The page ---
  return (
    <>
      <PageHeader
        title={complaint.title}
        description="Car complaint"
        actions={
          <>
            {canNotifyCustomer && (
              <Button variant="outline" onClick={() => setNotifyOpen(true)}>
                <SendIcon data-icon="inline-start" />
                Notify customer
              </Button>
            )}
            {access.canEditDetails && (
              <ConfirmDialog
                triggerLabel="Delete"
                title="Delete this complaint?"
                description="The complaint moves to the Archive with its notes and history. An admin with archive access can restore it from the Archive page."
                confirmLabel="Delete complaint"
                destructive
                onConfirm={handleDelete}
              />
            )}
          </>
        }
      />
      <ArchivedNotice deletedAt={complaint.deleted_at} />

      <InfoCard title="Details">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={complaint.status} />
          </DetailItem>
          <DetailItem label="Priority">
            <StatusBadge value={complaint.priority} />
          </DetailItem>
          <DetailItem label="Car">{carLink}</DetailItem>
          <DetailItem label="Booking">{bookingLink}</DetailItem>
          <DetailItem label="Reported by">{reporter}</DetailItem>
          <DetailItem label="Contact">{contact}</DetailItem>
          <DetailItem label="Assigned to">{assignedTo}</DetailItem>
          <DetailItem label="Created">{formatDateTime(complaint.created_at)}</DetailItem>
          <DetailItem label="Resolved">{formatDateTime(complaint.resolved_at)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Description">
        <p className="text-sm whitespace-pre-wrap">{description}</p>
      </InfoCard>

      {(access.canEditDetails || access.canAssign) && (
        <InfoCard title="Triage">
          <ComplaintTriageForm
            complaint={complaint}
            staff={staff}
            canEditDetails={access.canEditDetails}
            canAssign={access.canAssign}
            onSaved={handleSaved}
          />
        </InfoCard>
      )}

      {access.canWork && (
        <InfoCard title="Work on this complaint">
          <ComplaintWorkForm complaint={complaint} onSaved={handleSaved} />
        </InfoCard>
      )}

      {!access.canWork && (
        <InfoCard title="Resolution note">
          <p className="text-sm whitespace-pre-wrap">{showValue(complaint.resolution_note)}</p>
          <p className="text-xs text-muted-foreground">{notMineText}</p>
        </InfoCard>
      )}

      <ComplaintActivityCard
        complaint={complaint}
        getStaffName={getStaffName}
        canAddNote={access.canAddNote}
        reloadCount={activityReloadCount}
      />

      <NotifyCustomerDialog
        open={notifyOpen}
        onOpenChange={setNotifyOpen}
        complaint={complaint}
        onSent={() => setActivityReloadCount(activityReloadCount + 1)}
      />
    </>
  );
}
