// ---------------------------------------------------------------------
// Fines page: traffic fines and tolls that arrive for our cars.
// When a fine is entered the database finds the rental that had the
// car at that moment. From here an admin can:
//   - charge it to that customer (fine + admin fee on the booking)
//   - mark the driver as nominated, paid by us, disputed or cancelled
// Fines are never deleted.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { SearchInput } from "@/components/shared/SearchInput";
import { SelectableRow } from "@/components/shared/SelectableRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { FineFormDialog } from "@/features/fines/FineFormDialog";
import {
  canChargeFine,
  FINE_STATUS_FILTER_OPTIONS,
  getOffenceLabel,
} from "@/features/fines/fineOptions";
import { getErrorMessage } from "@/lib/errors";
import { daysUntil, formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { chargeFineToCustomer } from "@/services/finesService";
import type { FineRow } from "@/services/finesService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadFines,
  setFinesPage,
  setFinesSearch,
  setFinesStatusFilter,
} from "@/store/slices/finesSlice";

export const Route = createFileRoute("/_main/Fines")({
  beforeLoad: () => requirePermission("fines.read"),
  component: FinesPage,
});

const COLUMN_COUNT = 5;

// Open fines due within this many days are shown in amber.
const DUE_SOON_DAYS = 7;

function FinesPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector((state) => state.fines);
  const canEdit = useHasPermission("fines.write");
  const canWriteBookings = useHasPermission("bookings.write");
  const canCharge = canEdit && canWriteBookings;

  const [formOpen, setFormOpen] = useState(false);
  const [editingFine, setEditingFine] = useState<FineRow | null>(null);
  const [chargingFine, setChargingFine] = useState<FineRow | null>(null);

  useEffect(() => {
    void dispatch(loadFines(filters));
  }, [dispatch, filters]);

  function reload() {
    void dispatch(loadFines(filters));
  }

  function openAddForm() {
    setEditingFine(null);
    setFormOpen(true);
  }

  async function chargeFine(reason: string) {
    if (chargingFine === null) {
      return;
    }
    try {
      await chargeFineToCustomer(chargingFine.id, reason);
      toast.success("Fine added to the booking's extra charges");
      setChargingFine(null);
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No fines match these filters." />;
  } else {
    tableBody = rows.map((fine) => {
      let rental = <span className="text-muted-foreground">No rental at that time</span>;
      if (fine.booking !== null && fine.booking_id !== null) {
        let customerName = "Unknown customer";
        if (fine.customer !== null) {
          customerName = fine.customer.full_name;
        }
        rental = (
          <div>
            <Link
              to="/Bookings/$bookingId"
              params={{ bookingId: fine.booking_id }}
              className="font-medium hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {fine.booking.booking_number}
            </Link>
            <div className="text-xs text-muted-foreground">{customerName}</div>
          </div>
        );
      }

      let plate = "Unknown car";
      if (fine.car !== null) {
        plate = fine.car.plate_number;
      }

      // Amber when an open fine is due within a week (or overdue).
      let dueClass = "text-muted-foreground";
      const isOpen = fine.status === "received" || fine.status === "disputed";
      if (isOpen && fine.due_date !== null && daysUntil(fine.due_date) <= DUE_SOON_DAYS) {
        dueClass = "font-medium text-amber-600 dark:text-amber-400";
      }

      let chargeButton = null;
      if (canCharge && canChargeFine(fine.status, fine.booking_id)) {
        chargeButton = (
          <Button
            variant="outline"
            size="sm"
            title="Charge to the customer: adds the fine plus the admin fee to the booking's extra charges"
            onClick={(event) => {
              event.stopPropagation();
              setChargingFine(fine);
            }}
          >
            Charge
          </Button>
        );
      }

      const cells = (
        <>
          <TableCell>
            <div className="font-medium">
              {getOffenceLabel(fine.offence_type)} · {plate}
            </div>
            <div className="text-xs text-muted-foreground">{formatDateTime(fine.offence_at)}</div>
          </TableCell>
          <TableCell>{rental}</TableCell>
          <TableCell>
            <div>{fine.issuer}</div>
            <div className="text-xs text-muted-foreground">{fine.notice_number}</div>
          </TableCell>
          <TableCell className="text-right">
            <div>{formatMoney(fine.amount)}</div>
            <div className={`text-xs ${dueClass}`}>Due {formatDate(fine.due_date)}</div>
          </TableCell>
          <TableCell>
            <div className="flex flex-col items-start gap-2">
              <StatusBadge value={fine.status} />
              {chargeButton}
            </div>
          </TableCell>
        </>
      );

      if (canEdit) {
        return (
          <SelectableRow
            key={fine.id}
            onClick={() => {
              setEditingFine(fine);
              setFormOpen(true);
            }}
          >
            {cells}
          </SelectableRow>
        );
      }
      return <TableRow key={fine.id}>{cells}</TableRow>;
    });
  }

  let actions = null;
  if (canEdit) {
    actions = (
      <Button onClick={openAddForm}>
        <PlusIcon />
        Enter fine
      </Button>
    );
  }

  let chargeDescription = "";
  if (chargingFine !== null) {
    let customerName = "the customer";
    if (chargingFine.customer !== null) {
      customerName = chargingFine.customer.full_name;
    }
    chargeDescription = `${formatMoney(chargingFine.amount)} plus the admin fee will be added to ${customerName}'s booking as an extra charge. To undo it, waive the charge on the booking.`;
  }

  return (
    <>
      <PageHeader
        title="Fines"
        description="Traffic fines and tolls for our cars, matched to the rental that had the car. Click on a fine to edit it."
        actions={actions}
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search notice number or sender"
              onSearch={(text) => dispatch(setFinesSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={FINE_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setFinesStatusFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Offence and car</TableHead>
              <TableHead>Rental</TableHead>
              <TableHead>Notice</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>
        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setFinesPage(page))}
        />
      </TableCard>

      {formOpen && (
        <FineFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          fine={editingFine}
          onSaved={reload}
        />
      )}

      <ReasonDialog
        open={chargingFine !== null}
        onOpenChange={(open) => {
          if (!open) {
            setChargingFine(null);
          }
        }}
        title="Charge this fine to the customer?"
        description={chargeDescription}
        confirmLabel="Charge customer"
        onConfirm={chargeFine}
      />
    </>
  );
}
