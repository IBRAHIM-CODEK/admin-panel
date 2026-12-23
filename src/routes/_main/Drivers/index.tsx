// ---------------------------------------------------------------------
// All drivers page: searchable, filterable, paginated table of drivers.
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
import { ArrowColumnHead, ClickableRow } from "@/components/shared/ClickableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { DriverFormDialog } from "@/features/drivers/DriverFormDialog";
import { DRIVER_STATUS_FILTER_OPTIONS } from "@/features/drivers/driverOptions";
import { showValue } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/Redux/hooks";
import {
  loadDrivers,
  setDriversPage,
  setDriversSearch,
  setDriversStatusFilter,
} from "@/Redux/slices/driversSlice";
import type { DriverWithCar } from "@/services/driversService";

export const Route = createFileRoute("/_main/Drivers/")({
  component: DriversPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

// The assigned car's plate, or "—" when the driver has no car.
function getCarPlate(driver: DriverWithCar): string {
  if (driver.car === null) {
    return "—";
  }
  return driver.car.plate_number;
}

function DriversPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, error, filters } = useAppSelector((state) => state.drivers);
  const canEdit = useHasPermission("drivers.write");
  const [formOpen, setFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadDrivers(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadDrivers(filters));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={error} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No drivers match these filters." />
    );
  } else {
    tableBody = rows.map((driver) => (
      <ClickableRow key={driver.id} href={`/Drivers/${driver.id}`}>
        <TableCell>
          <Link
            to="/Drivers/$driverId"
            params={{ driverId: driver.id }}
            className="font-medium hover:underline"
          >
            {driver.full_name}
          </Link>
        </TableCell>
        <TableCell className="text-muted-foreground">{driver.email}</TableCell>
        <TableCell>{driver.license_number}</TableCell>
        <TableCell>{getCarPlate(driver)}</TableCell>
        <TableCell>{showValue(driver.rating)}</TableCell>
        <TableCell>
          <StatusBadge value={driver.status} />
        </TableCell>
      </ClickableRow>
    ));
  }

  return (
    <>
      <PageHeader
        title="All drivers"
        description="People who drive Flux cars."
        actions={
          canEdit && (
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add driver
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search name, email or licence"
              onSearch={(text) => dispatch(setDriversSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={DRIVER_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setDriversStatusFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Licence</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Status</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setDriversPage(page))}
        />
      </TableCard>

      <DriverFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        driver={null}
        onSaved={reloadTable}
      />
    </>
  );
}
