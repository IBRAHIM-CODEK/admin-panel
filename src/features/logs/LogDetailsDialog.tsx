// ---------------------------------------------------------------------
// Pop-up that shows what one audit log entry changed.
// For an update it lists only the fields whose value changed
// (before -> after). For an insert or delete it lists every field.
// ---------------------------------------------------------------------
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { formatDateTime, formatLabel } from "@/lib/format";
import type { AuditLog } from "@/types/database";

// One line in the "what changed" table.
interface FieldChange {
  field: string;
  before: string;
  after: string;
}

// Show any JSON value as short readable text.
function valueToText(value: unknown): string {
  if (value === undefined || value === null) {
    return "—";
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value);
}

// Compare the old and new row field by field.
function findChanges(log: AuditLog): FieldChange[] {
  let oldData: Record<string, unknown> = {};
  if (log.old_data !== null) {
    oldData = log.old_data;
  }
  let newData: Record<string, unknown> = {};
  if (log.new_data !== null) {
    newData = log.new_data;
  }

  // Every field name that appears in either version, without repeats.
  const fieldNames: string[] = [];
  for (const name of Object.keys(oldData)) {
    fieldNames.push(name);
  }
  for (const name of Object.keys(newData)) {
    if (!fieldNames.includes(name)) {
      fieldNames.push(name);
    }
  }

  const changes: FieldChange[] = [];
  for (const name of fieldNames) {
    const before = valueToText(oldData[name]);
    const after = valueToText(newData[name]);

    // For updates (archive and restore are updates too), skip fields
    // that did not change.
    const isUpdate =
      log.action === "update" || log.action === "archive" || log.action === "restore";
    if (isUpdate && before === after) {
      continue;
    }
    // updated_at always changes on an update, so it is just noise.
    if (isUpdate && name === "updated_at") {
      continue;
    }

    changes.push({ field: name, before: before, after: after });
  }
  return changes;
}

interface LogDetailsDialogProps {
  // The log entry to show. null = dialog closed.
  log: AuditLog | null;
  onClose: () => void;
}

export function LogDetailsDialog({ log, onClose }: LogDetailsDialogProps) {
  function handleOpenChange(open: boolean) {
    if (!open) {
      onClose();
    }
  }

  if (log === null) {
    return null;
  }

  const changes = findChanges(log);

  let actor = "System (no signed-in admin)";
  if (log.actor_email !== null) {
    actor = log.actor_email;
  }

  let recordId = "—";
  if (log.record_id !== null) {
    recordId = log.record_id;
  }

  // Older entries and new records (inserts) have no reason.
  let reasonText = "No reason given.";
  if (log.reason !== null) {
    reasonText = log.reason;
  }

  return (
    <Dialog open={true} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StatusBadge value={log.action} />
            {formatLabel(log.table_name)}
          </DialogTitle>
          <DialogDescription>
            By {actor} on {formatDateTime(log.created_at)}. Record id: {recordId}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl border p-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Reason / note</p>
          <p className="whitespace-pre-wrap">{reasonText}</p>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Field</TableHead>
                <TableHead>Before</TableHead>
                <TableHead>After</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {changes.length === 0 && (
                <TableMessageRow columns={3} message="No field values changed." />
              )}
              {changes.map((change) => (
                <TableRow key={change.field}>
                  <TableCell className="font-medium">{change.field}</TableCell>
                  <TableCell className="max-w-56 whitespace-normal break-words text-muted-foreground">
                    {change.before}
                  </TableCell>
                  <TableCell className="max-w-56 whitespace-normal break-words">
                    {change.after}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
