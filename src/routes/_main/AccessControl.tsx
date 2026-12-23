// ---------------------------------------------------------------------
// Access control page: roles on the left, the selected role's
// permissions on the right. Only the super admin can open this page:
// they create and delete roles and tick/untick permissions. System
// roles are read-only. Everyone else gets a short "not allowed" message
// (the sidebar link is hidden for them too).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { PermissionList } from "@/features/accessControl/PermissionList";
import { RoleFormDialog } from "@/features/accessControl/RoleFormDialog";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { useIsSuperAdmin } from "@/store/hooks";
import {
  addPermissionToRole,
  deleteRole,
  fetchPermissions,
  fetchRolePermissions,
  fetchRolesWithCounts,
  removePermissionFromRole,
} from "@/services/rolesService";
import type { RoleWithCount } from "@/services/rolesService";
import type { Permission, RolePermission } from "@/types/database";
import { requireSuperAdmin } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/AccessControl")({
  beforeLoad: () => requireSuperAdmin(),
  component: AccessControlPage,
});

function AccessControlPage() {
  const isSuperAdmin = useIsSuperAdmin();

  if (!isSuperAdmin) {
    return (
      <PageHeader
        title="Access control"
        description="Only the super admin can manage roles and permissions."
      />
    );
  }

  return <AccessControlContent />;
}

function AccessControlContent() {
  // Only the super admin gets here, but keep the flag so the code reads
  // the same as the other pages.
  const canManage = useIsSuperAdmin();

  const [roles, setRoles] = useState<RoleWithCount[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [links, setLinks] = useState<RolePermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [savingPermissionId, setSavingPermissionId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  // Add 1 to this to load everything again (after creating/deleting a role).
  const [reloadCount, setReloadCount] = useState(0);

  // Load roles, permissions and the links between them.
  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      try {
        // Start the requests together instead of one after another.
        const [loadedRoles, loadedPermissions, loadedLinks] = await Promise.all([
          fetchRolesWithCounts(),
          fetchPermissions(),
          fetchRolePermissions(),
        ]);
        if (cancelled) {
          return;
        }
        setRoles(loadedRoles);
        setPermissions(loadedPermissions);
        setLinks(loadedLinks);
        setErrorMessage("");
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
  }, [reloadCount]);

  // Which role is shown on the right. If none is picked (or the picked
  // one was deleted), show the first role.
  let selectedRole: RoleWithCount | undefined = roles.find((role) => role.id === selectedRoleId);
  if (selectedRole === undefined && roles.length > 0) {
    selectedRole = roles[0];
  }

  // Ids of the permissions the selected role has.
  const grantedIds: string[] = [];
  if (selectedRole !== undefined) {
    for (const link of links) {
      if (link.role_id === selectedRole.id) {
        grantedIds.push(link.permission_id);
      }
    }
  }

  async function handleToggle(permission: Permission, granted: boolean) {
    if (selectedRole === undefined) {
      return;
    }
    const roleId = selectedRole.id;
    setSavingPermissionId(permission.id);

    try {
      if (granted) {
        await addPermissionToRole(roleId, permission.id);
        // Add the new link to the list on screen.
        setLinks([...links, { role_id: roleId, permission_id: permission.id }]);
      } else {
        await removePermissionFromRole(roleId, permission.id);
        // Remove the link from the list on screen.
        const remainingLinks = links.filter(
          (link) => !(link.role_id === roleId && link.permission_id === permission.id),
        );
        setLinks(remainingLinks);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingPermissionId("");
    }
  }

  async function handleDeleteRole(role: RoleWithCount) {
    try {
      await deleteRole(role.id);
      toast.success("Role deleted");
      setSelectedRoleId("");
      setReloadCount(reloadCount + 1);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Loading and error states ---
  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (errorMessage !== "") {
    return <PageHeader title="Access control" description={errorMessage} />;
  }

  // Can the selected role's permissions be changed here?
  let editable = false;
  if (canManage && selectedRole !== undefined && !selectedRole.is_system) {
    editable = true;
  }

  // Text under the permissions heading.
  let permissionsNote = "Changes apply the next time an admin with this role signs in.";
  if (selectedRole !== undefined && selectedRole.is_system) {
    permissionsNote = "This is a system role. Its permissions are fixed and cannot be changed.";
  } else if (!canManage) {
    permissionsNote = "Only the super admin can change permissions.";
  }

  return (
    <>
      <PageHeader
        title="Access control"
        description="Roles decide what each admin can see and change."
        actions={
          canManage && (
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add role
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Left: the list of roles */}
        <InfoCard title="Roles">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Admins</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.length === 0 && <TableMessageRow columns={2} message="No roles yet." />}
              {roles.map((role) => {
                let isSelected = false;
                if (selectedRole !== undefined && selectedRole.id === role.id) {
                  isSelected = true;
                }

                return (
                  <TableRow
                    key={role.id}
                    data-state={isSelected ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => setSelectedRoleId(role.id)}
                  >
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-2 font-medium">
                          {formatLabel(role.name)}
                          {role.is_system && <Badge variant="outline">System</Badge>}
                        </span>
                        <span className="text-xs text-muted-foreground">{role.description}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{role.adminCount}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </InfoCard>

        {/* Right: permissions of the selected role */}
        {selectedRole !== undefined && (
          <InfoCard
            title={`Permissions — ${formatLabel(selectedRole.name)}`}
            actions={
              canManage &&
              !selectedRole.is_system && (
                <ConfirmDialog
                  triggerLabel="Delete role"
                  title="Delete this role?"
                  description={`Admins with this role (${selectedRole.adminCount}) will be left without a role and lose access until they get a new one. This cannot be undone.`}
                  confirmLabel="Delete role"
                  destructive
                  onConfirm={() => handleDeleteRole(selectedRole)}
                />
              )
            }
          >
            <p className="text-sm text-muted-foreground">{permissionsNote}</p>
            <PermissionList
              permissions={permissions}
              grantedIds={grantedIds}
              editable={editable}
              savingId={savingPermissionId}
              onToggle={handleToggle}
            />
          </InfoCard>
        )}
      </div>

      <RoleFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={(role) => {
          setSelectedRoleId(role.id);
          setReloadCount(reloadCount + 1);
        }}
      />
    </>
  );
}
