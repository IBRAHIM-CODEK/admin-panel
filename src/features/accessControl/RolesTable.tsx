// ---------------------------------------------------------------------
// The list of roles on the access control page. Click a role to show
// its permissions next to the list.
// ---------------------------------------------------------------------
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { SelectableRow } from "@/components/shared/SelectableRow";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { formatLabel } from "@/lib/format";
import type { RoleWithCount } from "@/services/rolesService";

interface RolesTableProps {
  roles: RoleWithCount[];
  // The role whose permissions are shown next to the list.
  selectedRole: RoleWithCount | null;
  onSelectRole: (role: RoleWithCount) => void;
}

export function RolesTable({ roles, selectedRole, onSelectRole }: RolesTableProps) {
  function isSelected(role: RoleWithCount): boolean {
    if (selectedRole === null) {
      return false;
    }
    return selectedRole.id === role.id;
  }

  return (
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
          {roles.map((role) => (
            <SelectableRow
              key={role.id}
              isSelected={isSelected(role)}
              onClick={() => onSelectRole(role)}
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
            </SelectableRow>
          ))}
        </TableBody>
      </Table>
    </InfoCard>
  );
}
