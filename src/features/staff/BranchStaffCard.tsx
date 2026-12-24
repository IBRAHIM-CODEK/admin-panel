// ---------------------------------------------------------------------
// "Staff at this branch" card on a branch page: who works there (not
// those who left), their job and employment. Admins with staff.write
// can add someone straight to this branch.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { fetchStaffForBranch } from "@/services/staffService";
import { useHasPermission } from "@/store/hooks";
import type { StaffMember } from "@/types/database";
import { StaffFormDialog } from "./StaffFormDialog";
import { getEmploymentTypeLabel, getStaffJobLabel } from "./staffOptions";

interface BranchStaffCardProps {
  branchId: string;
  // false for a closed or archived branch: no "Add staff" button.
  canAdd: boolean;
}

export function BranchStaffCard({ branchId, canAdd }: BranchStaffCardProps) {
  const canEdit = useHasPermission("staff.write");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  // Adding 1 loads the list again (after adding someone).
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchStaffForBranch(branchId)
      .then((rows) => {
        if (!cancelled) {
          setStaff(rows);
          setLoaded(true);
        }
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
    return () => {
      cancelled = true;
    };
  }, [branchId, reloadCount]);

  let addButton = null;
  if (canEdit && canAdd) {
    addButton = (
      <Button
        size="sm"
        variant="outline"
        onClick={() => setFormOpen(true)}
        title="Add a worker to this branch"
      >
        <PlusIcon data-icon="inline-start" />
        Add staff
      </Button>
    );
  }

  let emptyMessage = "Loading...";
  if (loaded) {
    emptyMessage = "Nobody works at this branch yet.";
  }

  return (
    <InfoCard title={`Staff at this branch (${staff.length})`} actions={addButton}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Job</TableHead>
            <TableHead>Employment</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.length === 0 && <TableMessageRow columns={4} message={emptyMessage} />}
          {staff.map((member) => (
            <TableRow key={member.id}>
              <TableCell>
                <Link
                  to="/Staff/$staffId"
                  params={{ staffId: member.id }}
                  className="font-medium hover:underline"
                >
                  {member.full_name}
                </Link>
                {member.phone !== null && (
                  <div className="text-xs text-muted-foreground">{member.phone}</div>
                )}
              </TableCell>
              <TableCell className="whitespace-normal">{getStaffJobLabel(member.job)}</TableCell>
              <TableCell className="whitespace-normal">
                {getEmploymentTypeLabel(member.employment_type)}
              </TableCell>
              <TableCell>
                <StatusBadge value={member.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {formOpen && (
        <StaffFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          member={null}
          defaultBranchId={branchId}
          onSaved={() => setReloadCount((count) => count + 1)}
        />
      )}
    </InfoCard>
  );
}
