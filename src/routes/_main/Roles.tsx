// ---------------------------------------------------------------------
// Roles page: roles on the left, the selected role's permissions on the
// right. Open to the super admin and to admins with "roles.manage".
//
// Role managers have limits (the database checks them too):
//   - they can only tick or untick permissions their own role has
//   - they can't change their own role
//   - they can only delete roles nobody has
// System roles (super admin) can't be changed by anyone.
//
// Ticking a permission saves straight away. Unticking one, or deleting a
// role, first asks for a reason, which is kept in the logs.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { InfoCard } from "@/components/shared/InfoCard";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { PermissionList } from "@/features/roles/PermissionList";
import { RoleFormDialog } from "@/features/roles/RoleFormDialog";
import { RolesTable } from "@/features/roles/RolesTable";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import {
  addPermissionToRole,
  deleteRole,
  fetchPermissions,
  fetchRolePermissions,
  fetchRolesWithCounts,
  removePermissionFromRole,
} from "@/services/rolesService";
import type { RoleWithCount } from "@/services/rolesService";
import { useAppSelector, useIsSuperAdmin } from "@/store/hooks";
import type { Permission, RolePermission } from "@/types/database";

export const Route = createFileRoute("/_main/Roles")({
  beforeLoad: () => requirePermission("roles.manage"),
  component: RolesPage,
});

// Is this link the one between the given role and permission?
function isLinkBetween(link: RolePermission, roleId: string, permissionId: string): boolean {
  return link.role_id === roleId && link.permission_id === permissionId;
}

function RolesPage() {
  const isSuperAdmin = useIsSuperAdmin();
  const myAdmin = useAppSelector((state) => state.auth.admin);
  const myRolePermissions = useAppSelector((state) => state.auth.rolePermissions);

  const [roles, setRoles] = useState<RoleWithCount[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  // Which role has which permission.
  const [links, setLinks] = useState<RolePermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [savingPermissionId, setSavingPermissionId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  // The permission the admin unticked, waiting for a reason before it is removed.
  const [permissionToRemove, setPermissionToRemove] = useState<Permission | null>(null);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);

  let myRoleId = "";
  if (myAdmin !== null && myAdmin.role_id !== null) {
    myRoleId = myAdmin.role_id;
  }

  // Load roles, permissions and the links between them.
  async function loadPage() {
    try {
      // Start the requests together instead of one after another.
      const [loadedRoles, loadedPermissions, loadedLinks] = await Promise.all([
        fetchRolesWithCounts(),
        fetchPermissions(),
        fetchRolePermissions(),
      ]);

      setRoles(loadedRoles);
      setPermissions(loadedPermissions);
      setLinks(loadedLinks);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  // Load the page once when it opens.
  useEffect(() => {
    // The linter can't see that loadPage only sets state after its await.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadPage();
  }, []);

  // The permissions this admin may hand out: all of them for the super
  // admin, only their own role's for a role manager.
  const allowedPermissionIds: string[] = [];
  const lockedPermissionKeys: string[] = [];
  for (const permission of permissions) {
    if (isSuperAdmin || myRolePermissions.includes(permission.key)) {
      allowedPermissionIds.push(permission.id);
    } else {
      lockedPermissionKeys.push(permission.key);
    }
  }

  function canEditRole(role: RoleWithCount): boolean {
    if (role.is_system) {
      return false;
    }
    if (isSuperAdmin) {
      return true;
    }
    return role.id !== myRoleId;
  }

  function canDeleteRole(role: RoleWithCount): boolean {
    if (role.is_system) {
      return false;
    }
    // A role that admins still have can't be deleted: move them first.
    if (role.adminCount > 0) {
      return false;
    }
    if (isSuperAdmin) {
      return true;
    }
    return role.id !== myRoleId;
  }

  // Which role is shown on the right. If none is picked (or the picked
  // one was deleted), show the first role.
  let selectedRole: RoleWithCount | null = null;
  for (const role of roles) {
    if (role.id === selectedRoleId) {
      selectedRole = role;
      break;
    }
  }
  if (selectedRole === null && roles.length > 0) {
    selectedRole = roles[0];
  }

  // Ids of the permissions the selected role has.
  const grantedIds: string[] = [];
  if (selectedRole !== null) {
    for (const link of links) {
      if (link.role_id === selectedRole.id) {
        grantedIds.push(link.permission_id);
      }
    }
  }

  // Ticking adds the permission straight away. Unticking opens the
  // reason pop-up; handleRemovePermission runs after it is confirmed.
  async function handleToggle(permission: Permission, granted: boolean) {
    if (selectedRole === null) {
      return;
    }

    if (!granted) {
      setPermissionToRemove(permission);
      setRemoveDialogOpen(true);
      return;
    }

    const roleId = selectedRole.id;
    setSavingPermissionId(permission.id);
    try {
      await addPermissionToRole(roleId, permission.id);
      // Add the new link to the list on screen.
      setLinks([...links, { role_id: roleId, permission_id: permission.id }]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingPermissionId("");
    }
  }

  async function handleRemovePermission(reason: string) {
    if (selectedRole === null || permissionToRemove === null) {
      return;
    }
    const roleId = selectedRole.id;
    const permissionId = permissionToRemove.id;
    setSavingPermissionId(permissionId);

    try {
      await removePermissionFromRole(roleId, permissionId, reason);
      // Keep every link on screen except the one just removed.
      const remainingLinks: RolePermission[] = [];
      for (const link of links) {
        if (!isLinkBetween(link, roleId, permissionId)) {
          remainingLinks.push(link);
        }
      }
      setLinks(remainingLinks);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingPermissionId("");
    }
  }

  async function handleDeleteRole(role: RoleWithCount, reason: string) {
    try {
      await deleteRole(role.id, reason);
      toast.success("Role moved to the Archive");
      setSelectedRoleId("");
      void loadPage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  function handleRoleCreated(roleId: string) {
    setSelectedRoleId(roleId);
    void loadPage();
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
    return <PageHeader title="Roles" description={errorMessage} />;
  }

  // Right side: the permissions of the selected role.
  let permissionsCard = null;
  if (selectedRole !== null) {
    let permissionsNote = "Ticking a permission applies straight away. Unticking asks why first.";
    if (selectedRole.is_system) {
      permissionsNote = "This is a system role. Its permissions are fixed and cannot be changed.";
    } else if (!canEditRole(selectedRole)) {
      permissionsNote = "This is your own role. Only the super admin can change it.";
    } else if (!isSuperAdmin) {
      permissionsNote = "You can tick or untick the permissions your own role has.";
    }

    let deleteButton = null;
    if (canDeleteRole(selectedRole)) {
      const deleteDescription =
        "The role moves to the Archive. An admin with archive access can restore it from the Archive page.";
      deleteButton = (
        <ConfirmDialog
          triggerLabel="Delete role"
          title="Delete this role?"
          description={deleteDescription}
          confirmLabel="Delete role"
          destructive
          onConfirm={(reason) => handleDeleteRole(selectedRole, reason)}
        />
      );
    }

    permissionsCard = (
      <InfoCard title={"Permissions — " + formatLabel(selectedRole.name)} actions={deleteButton}>
        <p className="text-sm text-muted-foreground">{permissionsNote}</p>
        <PermissionList
          permissions={permissions}
          grantedIds={grantedIds}
          editable={canEditRole(selectedRole)}
          allowedIds={allowedPermissionIds}
          savingId={savingPermissionId}
          onToggle={handleToggle}
        />
      </InfoCard>
    );
  }

  // Words for the "remove permission" pop-up, e.g.
  // "Remove 'View cars' from Front desk lead?"
  let removeTitle = "Remove this permission?";
  if (permissionToRemove !== null && selectedRole !== null) {
    removeTitle = `Remove '${permissionToRemove.description}' from ${formatLabel(selectedRole.name)}?`;
  }

  return (
    <>
      <PageHeader
        title="Roles"
        description="A role is a named set of permissions. Each admin has one role."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            Add role
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          <RolesTable
            roles={roles}
            selectedRole={selectedRole}
            onSelectRole={(role) => setSelectedRoleId(role.id)}
          />
        </div>
        {permissionsCard}
      </div>

      {formOpen && (
        <RoleFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          permissions={permissions}
          lockedKeys={lockedPermissionKeys}
          onSaved={handleRoleCreated}
        />
      )}

      <ReasonDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title={removeTitle}
        description="Admins with this role lose this permission straight away."
        confirmLabel="Remove"
        destructive
        onConfirm={(reason) => handleRemovePermission(reason)}
      />
    </>
  );
}
