// ---------------------------------------------------------------------
// The "Maintenance" card on a car's page: the car's latest work, and
// (for admins with maintenance.write) buttons to add or edit work.
// It loads its own data, so the car page only has to place it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { PlusIcon } from "lucide-react";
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
import { SelectableRow } from "@/components/shared/SelectableRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDay, formatLabel, formatMoney } from "@/lib/format";
import { fetchMaintenanceForCar } from "@/services/maintenanceService";
import type { MaintenanceRow } from "@/services/maintenanceService";
import { useHasPermission } from "@/store/hooks";
import { MaintenanceFormDialog } from "./MaintenanceFormDialog";

const COLUMN_COUNT = 5;

interface CarMaintenanceCardProps {
  carId: string;
  // Called after work is saved, because starting or finishing work
  // changes the car's status and odometer.
  onSaved: () => void;
}

export function CarMaintenanceCard({ carId, onSaved }: CarMaintenanceCardProps) {
  const canEdit = useHasPermission("maintenance.write");

  const [records, setRecords] = useState<MaintenanceRow[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MaintenanceRow | null>(null);

  async function loadRecords() {
    try {
      setRecords(await fetchMaintenanceForCar(carId));
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  useEffect(() => {
    // The linter can't see that loadRecords only sets state after its await.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadRecords();
    // loadRecords only depends on carId.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [carId]);

  function openAddForm() {
    setEditingRecord(null);
    setFormOpen(true);
  }

  function openEditForm(record: MaintenanceRow) {
    setEditingRecord(record);
    setFormOpen(true);
  }

  function handleSaved() {
    void loadRecords();
    onSaved();
  }

  let tableBody;
  if (errorMessage !== "") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (records.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No work recorded yet." />;
  } else {
    tableBody = records.map((record) => {
      let cost = "—";
      if (record.cost !== null) {
        cost = formatMoney(record.cost);
      }

      const cells = (
        <>
          <TableCell>{formatDay(record.scheduled_for, "long")}</TableCell>
          <TableCell>{formatLabel(record.kind)}</TableCell>
          <TableCell className="max-w-72 truncate">{record.description}</TableCell>
          <TableCell>{cost}</TableCell>
          <TableCell>
            <StatusBadge value={record.status} />
          </TableCell>
        </>
      );

      if (canEdit) {
        return (
          <SelectableRow key={record.id} onClick={() => openEditForm(record)}>
            {cells}
          </SelectableRow>
        );
      }
      return <TableRow key={record.id}>{cells}</TableRow>;
    });
  }

  let actions = null;
  if (canEdit) {
    actions = (
      <Button size="sm" variant="outline" onClick={openAddForm}>
        <PlusIcon />
        Add work
      </Button>
    );
  }

  return (
    <InfoCard title="Maintenance" actions={actions}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>What</TableHead>
            <TableHead>Cost</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{tableBody}</TableBody>
      </Table>

      {formOpen && (
        <MaintenanceFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          record={editingRecord}
          carId={carId}
          onSaved={handleSaved}
        />
      )}
    </InfoCard>
  );
}
