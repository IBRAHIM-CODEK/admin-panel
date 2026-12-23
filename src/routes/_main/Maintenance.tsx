// ---------------------------------------------------------------------
// Maintenance page: services, repairs, inspections, tyres and cleaning.
// By default it shows the work still to do, soonest first.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SelectableRow } from "@/components/shared/SelectableRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { MaintenanceFormDialog } from "@/features/maintenance/MaintenanceFormDialog";
import { MAINTENANCE_STATUS_FILTER_OPTIONS } from "@/features/maintenance/maintenanceOptions";
import { formatDay, formatLabel, formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import type { MaintenanceRow } from "@/services/maintenanceService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadMaintenance,
  setMaintenancePage,
  setMaintenanceStatusFilter,
} from "@/store/slices/maintenanceSlice";

export const Route = createFileRoute("/_main/Maintenance")({
  beforeLoad: () => requirePermission("maintenance.read"),
  component: MaintenancePage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

function MaintenancePage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.maintenance,
  );
  const canEdit = useHasPermission("maintenance.write");

  // The form is open when formOpen is true. editingRecord is the record
  // being edited, or null when adding new work.
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MaintenanceRow | null>(null);

  // Load the table again whenever the filter or the page changes.
  useEffect(() => {
    void dispatch(loadMaintenance(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadMaintenance(filters));
  }

  function openAddForm() {
    setEditingRecord(null);
    setFormOpen(true);
  }

  function openEditForm(record: MaintenanceRow) {
    setEditingRecord(record);
    setFormOpen(true);
  }

  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="Nothing to show here." />;
  } else {
    tableBody = rows.map((record) => {
      let cost = "—";
      if (record.cost !== null) {
        cost = formatMoney(record.cost);
      }

      let carCell = <span className="text-muted-foreground">—</span>;
      if (record.car !== null) {
        carCell = (
          <Link
            to="/Cars/$carId"
            params={{ carId: record.car_id }}
            className="font-medium hover:underline"
          >
            {record.car.plate_number}
          </Link>
        );
      }

      const cells = (
        <>
          <TableCell>{formatDay(record.scheduled_for, "long")}</TableCell>
          <TableCell>{carCell}</TableCell>
          <TableCell>{formatLabel(record.kind)}</TableCell>
          <TableCell className="max-w-80 truncate">{record.description}</TableCell>
          <TableCell>{cost}</TableCell>
          <TableCell>
            <StatusBadge value={record.status} />
          </TableCell>
        </>
      );

      // Admins who can edit open the form by clicking the row.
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
      <Button onClick={openAddForm}>
        <PlusIcon />
        Add work
      </Button>
    );
  }

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Services, repairs and inspections. A car being worked on can't be rented."
        actions={actions}
      />

      <TableCard
        toolbar={
          <FilterSelect
            label="Filter by status"
            value={filters.status}
            options={MAINTENANCE_STATUS_FILTER_OPTIONS}
            onChange={(value) => dispatch(setMaintenanceStatusFilter(value))}
          />
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>What</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setMaintenancePage(page))}
        />
      </TableCard>

      {formOpen && (
        <MaintenanceFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          record={editingRecord}
          carId={null}
          onSaved={reloadTable}
        />
      )}
    </>
  );
}
