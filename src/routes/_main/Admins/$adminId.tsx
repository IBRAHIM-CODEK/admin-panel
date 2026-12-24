// ---------------------------------------------------------------------
// One admin's page: who they are, where they work, everything they can
// do (from their role, plus temporary access) and the latest changes
// they made. Only the super admin can edit or remove admins, and
// nobody can edit their own account.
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
import { ArchivedNotice } from "@/components/shared/ArchivedNotice";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { AdminFormDialog } from "@/features/admins/AdminFormDialog";
import { getAdminDisplayName } from "@/features/admins/adminText";
import { getLogTableLabel } from "@/features/logs/logOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel, showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import {
  deleteAdmin,
  fetchAdminActivity,
  fetchAdminById,
  fetchAdminPermissions,
} from "@/services/adminsService";
import type { AdminPermission, AdminWithRole } from "@/services/adminsService";
import { fetchRoles } from "@/services/rolesService";
import { useAppSelector, useHasPermission, useIsSuperAdmin } from "@/store/hooks";
import type { AuditLog, Role } from "@/types/database";

export const Route = createFileRoute("/_main/Admins/$adminId")({
  beforeLoad: () => requirePermission("admins.read"),
  component: AdminPage,
});

// How many of their latest changes to show.
const ACTIVITY_LIMIT = 15;

const SUPER_ADMIN_ROLE = "super_admin";

interface AdminPageData {
  admin: AdminWithRole;
  permissions: AdminPermission[];
  activity: AuditLog[];
}

function AdminPage() {
  const { adminId } = Route.useParams();
  const navigate = useNavigate();
  const isSuperAdmin = useIsSuperAdmin();
  const canReadLogs = useHasPermission("logs.read");
  const myAdmin = useAppSelector((state) => state.auth.admin);

  const [data, setData] = useState<AdminPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  // Adding 1 loads the page again (after an edit).
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        const admin = await fetchAdminById(adminId);
        if (admin === null) {
          if (!cancelled) {
            setErrorMessage("This admin doesn't exist, or you can't see them.");
          }
          return;
        }
        let activityRequest: Promise<AuditLog[]> = Promise.resolve([]);
        if (canReadLogs) {
          activityRequest = fetchAdminActivity(adminId, ACTIVITY_LIMIT);
        }
        const [permissions, activity] = await Promise.all([
          fetchAdminPermissions(admin.role_id, adminId),
          activityRequest,
        ]);
        if (cancelled) {
          return;
        }
        setData({ admin: admin, permissions: permissions, activity: activity });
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
  }, [adminId, canReadLogs, reloadCount]);

  // The edit form needs the roles.
  useEffect(() => {
    if (!isSuperAdmin) {
      return;
    }
    fetchRoles()
      .then(setRoles)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, [isSuperAdmin]);

  async function handleRemove(reason: string) {
    try {
      await deleteAdmin(adminId, reason);
      toast.success("Admin removed and moved to the Archive");
      await navigate({ to: "/Admins" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (loading && data === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || data === null) {
    return <PageHeader title="Admin not found" description={errorMessage} />;
  }

  const { admin } = data;
  const isMe = myAdmin !== null && myAdmin.id === admin.id;
  const isArchived = admin.deleted_at !== null;
  // Only the super admin edits admins, never their own account.
  const canEdit = isSuperAdmin && !isMe && !isArchived;

  let roleName = "No role";
  if (admin.role !== null) {
    roleName = formatLabel(admin.role.name);
  }

  let branch = <span className="text-muted-foreground">All branches / head office</span>;
  if (admin.branch !== null && admin.branch_id !== null) {
    branch = (
      <Link
        to="/Branches/$branchId"
        params={{ branchId: admin.branch_id }}
        className="underline-offset-4 hover:underline"
      >
        {admin.branch.name}
      </Link>
    );
  }

  let description = admin.email;
  if (isMe) {
    description = `${admin.email} · This is you: nobody can change their own role or status.`;
  }

  return (
    <>
      <PageHeader
        title={getAdminDisplayName(admin)}
        description={description}
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setFormOpen(true)}>
                Edit
              </Button>
              <ConfirmDialog
                triggerLabel="Remove"
                title="Remove this admin?"
                description="They lose all access and move to the Archive. Complaints they were working on go back to 'not assigned'. They can be restored from the Archive page (they come back switched off)."
                confirmLabel="Remove admin"
                destructive
                onConfirm={handleRemove}
              />
            </>
          )
        }
      />
      <ArchivedNotice deletedAt={admin.deleted_at} />

      <InfoCard title="Account">
        <DetailGrid>
          <DetailItem label="Status">
            <StatusBadge value={admin.status} />
          </DetailItem>
          <DetailItem label="Role">{roleName}</DetailItem>
          <DetailItem label="Job title">{showValue(admin.job_title)}</DetailItem>
          <DetailItem label="Home branch">{branch}</DetailItem>
          <DetailItem label="Phone">{showValue(admin.phone)}</DetailItem>
          <DetailItem label="Joined">{formatDateTime(admin.created_at)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(admin.updated_at)}</DetailItem>
        </DetailGrid>
      </InfoCard>

      <InfoCard title="What they can do">
        <AdminPermissionList
          isSuperAdminRole={admin.role !== null && admin.role.name === SUPER_ADMIN_ROLE}
          isActive={admin.status === "active"}
          permissions={data.permissions}
          canSeeTemporary={isSuperAdmin || isMe}
        />
      </InfoCard>

      {canReadLogs && (
        <InfoCard
          title="Latest changes they made"
          actions={
            <Button size="sm" variant="outline" render={<Link to="/Logs" />} nativeButton={false}>
              All logs
            </Button>
          }
        >
          <AdminActivityTable activity={data.activity} />
        </InfoCard>
      )}

      {canEdit && formOpen && (
        <AdminFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          admin={admin}
          roles={roles}
          onSaved={() => setReloadCount((count) => count + 1)}
        />
      )}
    </>
  );
}

// ----- Permissions, grouped like on the Roles page -----

interface AdminPermissionListProps {
  isSuperAdminRole: boolean;
  isActive: boolean;
  permissions: AdminPermission[];
  // Temporary access of other admins is only visible to the super admin.
  canSeeTemporary: boolean;
}

function AdminPermissionList({
  isSuperAdminRole,
  isActive,
  permissions,
  canSeeTemporary,
}: AdminPermissionListProps) {
  if (isSuperAdminRole) {
    return (
      <p className="text-sm text-muted-foreground">
        Super admin: can do everything, including adding and removing admins and choosing what each
        role can do.
      </p>
    );
  }

  let inactiveNote = null;
  if (!isActive) {
    inactiveNote = (
      <p className="mb-3 text-sm text-amber-600 dark:text-amber-400">
        This admin isn&apos;t active, so they can&apos;t sign in or use any of this right now.
      </p>
    );
  }

  if (permissions.length === 0) {
    return (
      <>
        {inactiveNote}
        <p className="text-sm text-muted-foreground">Nothing: their role has no permissions.</p>
      </>
    );
  }

  // Group names in the order they first appear.
  const groups: string[] = [];
  for (const permission of permissions) {
    if (!groups.includes(permission.group_name)) {
      groups.push(permission.group_name);
    }
  }
  groups.sort();

  let temporaryNote = "Temporary access the super admin gave them is marked.";
  if (!canSeeTemporary) {
    temporaryNote = "From their role. Only the super admin sees temporary access given to others.";
  }

  return (
    <>
      {inactiveNote}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <div key={group}>
            <h3 className="mb-1 text-sm font-medium">{group}</h3>
            <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
              {permissions
                .filter((permission) => permission.group_name === group)
                .map((permission) => (
                  <li key={permission.key}>
                    {permission.description}
                    {permission.temporaryUntil !== null && (
                      <Badge variant="outline" className="ml-2">
                        Temporary, until {formatDateTime(permission.temporaryUntil)}
                      </Badge>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{temporaryNote}</p>
    </>
  );
}

// ----- Their latest changes, from the audit log -----

function AdminActivityTable({ activity }: { activity: AuditLog[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>What</TableHead>
          <TableHead>Reason</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {activity.length === 0 && (
          <TableMessageRow columns={3} message="No changes recorded yet." />
        )}
        {activity.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="text-muted-foreground">
              {formatDateTime(entry.created_at)}
            </TableCell>
            <TableCell className="whitespace-normal">
              <span className="flex items-center gap-2">
                <StatusBadge value={entry.action} />
                {getLogTableLabel(entry.table_name)}
              </span>
            </TableCell>
            <TableCell className="whitespace-normal text-muted-foreground">
              {showValue(entry.reason)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
