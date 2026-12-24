// ---------------------------------------------------------------------
// One staff member's page: their job, branch, employment, licence and
// emergency contact. Admins with staff.write can edit them or move
// them to the Archive ("Delete" never removes anyone for good).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArchivedNotice } from "@/components/shared/ArchivedNotice";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ExpiryDate } from "@/features/cars/ExpiryDate";
import { StaffFormDialog } from "@/features/staff/StaffFormDialog";
import {
  getEmploymentTypeLabel,
  getStaffJobLabel,
  jobNeedsLicence,
} from "@/features/staff/staffOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatDay, showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { archiveStaff, fetchStaffById } from "@/services/staffService";
import type { StaffRow } from "@/services/staffService";
import { useHasPermission } from "@/store/hooks";

export const Route = createFileRoute("/_main/Staff/$staffId")({
  beforeLoad: () => requirePermission("staff.read"),
  component: StaffMemberPage,
});

const ARCHIVE_DESCRIPTION =
  "They move to the Archive and leave the staff list and branch pages. Nothing is deleted: " +
  "an admin with archive access can restore them. If they have simply stopped working here, " +
  "edit them and set the status to Left instead.";

function StaffMemberPage() {
  const { staffId } = Route.useParams();
  const navigate = useNavigate();
  const canEdit = useHasPermission("staff.write");

  const [member, setMember] = useState<StaffRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  // Adding 1 loads the page again (after an edit).
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        const loaded = await fetchStaffById(staffId);
        if (cancelled) {
          return;
        }
        if (loaded === null) {
          setErrorMessage("This person isn't on the staff list, or you can't see them.");
          return;
        }
        setMember(loaded);
        setErrorMessage("");
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        setLoading(false);
      }
    }

    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [staffId, reloadCount]);

  async function handleArchive(reason: string) {
    try {
      await archiveStaff(staffId, reason);
      toast.success("Moved to the Archive");
      await navigate({ to: "/Staff" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (loading && member === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || member === null) {
    return <PageHeader title="Staff member not found" description={errorMessage} />;
  }

  let branch = <span className="text-muted-foreground">No single branch</span>;
  if (member.branch !== null && member.branch_id !== null) {
    branch = (
      <Link
        to="/Branches/$branchId"
        params={{ branchId: member.branch_id }}
        className="underline-offset-4 hover:underline"
      >
        {member.branch.name}
      </Link>
    );
  }

  let endLabel = "End date";
  if (member.employment_type === "contract") {
    endLabel = "Contract ends";
  } else if (member.status === "left") {
    endLabel = "Last day";
  }
  // A passed end date only matters while they still work here.
  let endDate = <span className="text-muted-foreground">None</span>;
  if (member.end_date !== null && member.status === "left") {
    endDate = <span>{formatDay(member.end_date, "long")}</span>;
  } else if (member.end_date !== null) {
    endDate = <ExpiryDate day={member.end_date} />;
  }

  let licenceNote = "";
  if (jobNeedsLicence(member.job)) {
    licenceNote = "Needed: this job drives customers' cars.";
  }

  const isArchived = member.deleted_at !== null;

  return (
    <>
      <PageHeader
        title={member.full_name}
        description={`${getStaffJobLabel(member.job)} · ${getEmploymentTypeLabel(member.employment_type)}`}
        actions={
          canEdit &&
          !isArchived && (
            <>
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Delete"
                title={`Move ${member.full_name} to the Archive?`}
                description={ARCHIVE_DESCRIPTION}
                confirmLabel="Move to Archive"
                destructive
                onConfirm={handleArchive}
              />
            </>
          )
        }
      />
      <ArchivedNotice deletedAt={member.deleted_at} />

      <InfoCard title="Job">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={member.status} />
          </DetailItem>
          <DetailItem label="Branch">{branch}</DetailItem>
          <DetailItem label="Job">{getStaffJobLabel(member.job)}</DetailItem>
          <DetailItem label="Duties">{showValue(member.duties)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Employment">
        <DetailGrid>
          <DetailItem label="Type">{getEmploymentTypeLabel(member.employment_type)}</DetailItem>
          <DetailItem label="Agency or company">{showValue(member.employer)}</DetailItem>
          <DetailItem label="Started">{formatDay(member.start_date, "long")}</DetailItem>
          <DetailItem label={endLabel}>{endDate}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Contact and licence">
        <DetailGrid>
          <DetailItem label="Email">{showValue(member.email)}</DetailItem>
          <DetailItem label="Phone">{showValue(member.phone)}</DetailItem>
          <DetailItem label="Emergency contact">
            {showValue(member.emergency_contact_name)}
            {member.emergency_contact_phone !== null && (
              <span className="block text-xs text-muted-foreground">
                {member.emergency_contact_phone}
              </span>
            )}
          </DetailItem>
          <DetailItem label="Driver licence">
            {showValue(member.licence_number)}
            {licenceNote !== "" && (
              <span className="block text-xs text-muted-foreground">{licenceNote}</span>
            )}
          </DetailItem>
          <DetailItem label="Licence expires">
            <ExpiryDate day={member.licence_expiry} />
          </DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="Notes">
        <p className="text-sm whitespace-pre-wrap">{showValue(member.notes)}</p>
        <p className="mt-3 text-xs text-muted-foreground">
          Added {formatDateTime(member.created_at)} · Last updated{" "}
          {formatDateTime(member.updated_at)}
        </p>
      </InfoCard>

      {canEdit && formOpen && (
        <StaffFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          member={member}
          onSaved={() => setReloadCount((count) => count + 1)}
        />
      )}
    </>
  );
}
