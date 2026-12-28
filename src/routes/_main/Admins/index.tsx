// ---------------------------------------------------------------------
// All admins page: everyone who can sign in to this panel.
// Admins are invite-only: the super admin adds them here with a name,
// email, password and role ("Add admin"). There is no public sign-up.
// Click on an admin to see what they can do and what they changed.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { AddAdminDialog } from "@/features/admins/AddAdminDialog";
import { ADMIN_STATUS_FILTER_OPTIONS } from "@/features/admins/adminOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, formatLabel } from "@/lib/format";
import { useAppDispatch, useAppSelector, useIsSuperAdmin } from "@/store/hooks";
import {
  loadAdmins,
  setAdminsPage,
  setAdminsSearch,
  setAdminsStatusFilter,
} from "@/store/slices/adminsSlice";
import { deleteAdmin } from "@/services/adminsService";
import type { AdminWithRole } from "@/services/adminsService";
import { fetchRoles } from "@/services/rolesService";
import type { Role } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Admins/")({
  beforeLoad: () => requirePermission("admins.read"),
  component: AdminsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

function AdminsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.admins,
  );
  const myAdmin = useAppSelector((state) => state.auth.admin);
  // Only the super admin can approve, edit and remove other admins.
  const canEdit = useIsSuperAdmin();

  const [roles, setRoles] = useState<Role[]>([]);
  const [addFormOpen, setAddFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadAdmins(filters));
  }, [dispatch, filters]);

  // Load the role list once, for the edit form.
  useEffect(() => {
    if (!canEdit) {
      return;
    }
    let cancelled = false;

    async function loadRoles() {
      try {
        const loadedRoles = await fetchRoles();
        if (!cancelled) {
          setRoles(loadedRoles);
        }
      } catch (error) {
        toast.error(getErrorMessage(error));
      }
    }

    void loadRoles();
    return () => {
      cancelled = true;
    };
  }, [canEdit]);

  function reloadTable() {
    void dispatch(loadAdmins(filters));
  }

  async function handleRemove(admin: AdminWithRole, reason: string) {
    try {
      await deleteAdmin(admin.id, reason);
      toast.success("Admin removed and moved to the Archive");
      reloadTable();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Is this row the signed-in admin? Nobody can edit their own row.
  function isMyRow(admin: AdminWithRole): boolean {
    if (myAdmin === null) {
      return false;
    }
    return myAdmin.id === admin.id;
  }

  // The button at the end of each row. Clicking the row itself opens the admin's page.
  function renderActions(admin: AdminWithRole) {
    if (!canEdit) {
      return null;
    }
    if (isMyRow(admin)) {
      return <span className="text-xs text-muted-foreground">Ask another admin</span>;
    }
    return (
      <div className="flex justify-end">
        <ConfirmDialog
          triggerLabel="Remove"
          title="Remove this admin?"
          description="They lose all access and move to the Archive. Complaints they were working on go back to 'not assigned'. They can be restored from the Archive page (they come back switched off)."
          confirmLabel="Remove admin"
          destructive
          onConfirm={(reason) => handleRemove(admin, reason)}
        />
      </div>
    );
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No admins match these filters." />;
  } else {
    tableBody = rows.map((admin) => {
      let roleName = "No role";
      if (admin.role !== null) {
        roleName = formatLabel(admin.role.name);
      }
      let name = admin.full_name;
      if (name === "") {
        name = "—";
      }
      // "Night support lead · City centre", or what is known of it.
      const workParts: string[] = [];
      if (admin.job_title !== null) {
        workParts.push(admin.job_title);
      }
      if (admin.branch !== null) {
        workParts.push(admin.branch.name);
      }

      const cells = (
        <>
          <TableCell className="font-medium">
            <span className="flex items-center gap-2">
              <Link
                to="/Admins/$adminId"
                params={{ adminId: admin.id }}
                className="hover:underline"
              >
                {name}
              </Link>
              {isMyRow(admin) && <Badge variant="outline">You</Badge>}
            </span>
            <div className="text-xs font-normal text-muted-foreground">{admin.email}</div>
            {workParts.length > 0 && (
              <div className="text-xs font-normal text-muted-foreground">
                {workParts.join(" · ")}
              </div>
            )}
          </TableCell>
          <TableCell>{roleName}</TableCell>
          <TableCell>
            <StatusBadge value={admin.status} />
          </TableCell>
          <TableCell className="text-muted-foreground">{formatDate(admin.created_at)}</TableCell>
          <TableCell className="text-right">{renderActions(admin)}</TableCell>
        </>
      );

      return (
        <LinkRow key={admin.id} href={`/Admins/${admin.id}`}>
          {cells}
        </LinkRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="All admins"
        description="People who can sign in to this panel. Only the super admin can add new admins."
        actions={
          canEdit && (
            <Button onClick={() => setAddFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add admin
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search name or email"
              onSearch={(text) => dispatch(setAdminsSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={ADMIN_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setAdminsStatusFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name and email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setAdminsPage(page))}
        />
      </TableCard>

      <AddAdminDialog
        open={addFormOpen}
        onOpenChange={setAddFormOpen}
        roles={roles}
        onSaved={reloadTable}
      />
    </>
  );
}
