// ---------------------------------------------------------------------
// Access control page: roles on the left, the selected role's
// permissions on the right. Only the super admin can open this page
// (see requireSuperAdmin below): they create and delete roles and
// tick/untick permissions. System roles are read-only.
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
import { PermissionList } from "@/features/accessControl/PermissionList";
import { RoleFormDialog } from "@/features/accessControl/RoleFormDialog";
import { RolesTable } from "@/features/accessControl/RolesTable";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import {
  addPermissionToRole,
  deleteRole,
  fetchPermissions,
  fetchRolePermissions,
  fetchRolesWithCounts,
  removePermissionFromRole,
} from "@/services/rolesService";
import type { RoleWithCount } from "@/services/rolesService";
import type { Permission, Role, RolePermission } from "@/types/database";
import { requireSuperAdmin } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/AccessControl")({
  beforeLoad: () => requireSuperAdmin(),
  component: AccessControlPage,
});

// Is this link the one between the given role and permission?
function isLinkBetween(link: RolePermission, roleId: string, permissionId: string): boolean {
  return link.role_id === roleId && link.permission_id === permissionId;
}

function AccessControlPage() {
  const [roles, setRoles] = useState<RoleWithCount[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  // Which role has which permission.
  const [links, setLinks] = useState<RolePermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [savingPermissionId, setSavingPermissionId] = useState("");
  const [formOpen, setFormOpen] = useState(false);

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

  async function handleToggle(permission: Permission, granted: boolean) {
    if (selectedRole === null) {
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
        // Keep every link on screen except the one just removed.
        const remainingLinks: RolePermission[] = [];
        for (const link of links) {
          if (!isLinkBetween(link, roleId, permission.id)) {
            remainingLinks.push(link);
          }
        }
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
      void loadPage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  function handleRoleCreated(role: Role) {
    setSelectedRoleId(role.id);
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
    return <PageHeader title="Access control" description={errorMessage} />;
  }

  // Right side: the permissions of the selected role.
  let permissionsCard = null;
  if (selectedRole !== null) {
    // System roles are fixed: no ticking, no deleting.
    let permissionsNote = "Changes apply the next time an admin with this role signs in.";
    let deleteButton = null;
    if (selectedRole.is_system) {
      permissionsNote = "This is a system role. Its permissions are fixed and cannot be changed.";
    } else {
      const deleteDescription =
        `Admins with this role (${selectedRole.adminCount}) will be left without a role ` +
        "and lose access until they get a new one. This cannot be undone.";
      deleteButton = (
        <ConfirmDialog
          triggerLabel="Delete role"
          title="Delete this role?"
          description={deleteDescription}
          confirmLabel="Delete role"
          destructive
          onConfirm={() => handleDeleteRole(selectedRole)}
        />
      );
    }

    permissionsCard = (
      <InfoCard title={"Permissions — " + formatLabel(selectedRole.name)} actions={deleteButton}>
        <p className="text-sm text-muted-foreground">{permissionsNote}</p>
        <PermissionList
          permissions={permissions}
          grantedIds={grantedIds}
          editable={!selectedRole.is_system}
          savingId={savingPermissionId}
          onToggle={handleToggle}
        />
      </InfoCard>
    );
  }

  return (
    <>
      <PageHeader
        title="Access control"
        description="Roles decide what each admin can see and change."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            Add role
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <RolesTable
          roles={roles}
          selectedRole={selectedRole}
          onSelectRole={(role) => setSelectedRoleId(role.id)}
        />
        {permissionsCard}
      </div>

      <RoleFormDialog open={formOpen} onOpenChange={setFormOpen} onSaved={handleRoleCreated} />
    </>
  );
}
