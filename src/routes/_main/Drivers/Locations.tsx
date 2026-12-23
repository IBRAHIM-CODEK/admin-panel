// ---------------------------------------------------------------------
// Driver locations page: the newest GPS point of every driver, with a
// map of the driver you select in the table.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClickableRow } from "@/components/shared/ClickableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoCard, TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { LocationMap } from "@/features/locations/LocationMap";
import { DRIVER_STATUS_FILTER_OPTIONS } from "@/features/locations/locationOptions";
import { describeLastSeen, getSignalStatus } from "@/features/locations/lastSeen";
import { formatDateTime, showValue } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/Redux/hooks";
import {
  loadDriverLocations,
  setDriverLocationsPage,
  setDriverLocationsSearch,
  setDriverLocationsStatusFilter,
} from "@/Redux/slices/driverLocationsSlice";
import type { DriverLatestLocation } from "@/types/database";

export const Route = createFileRoute("/_main/Drivers/Locations")({
  component: DriverLocationsPage,
});

const COLUMN_COUNT = 6;

function DriverLocationsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, error, filters } = useAppSelector(
    (state) => state.driverLocations,
  );

  // The driver shown on the map. If nothing is picked, show the first row.
  const [selectedDriverId, setSelectedDriverId] = useState("");

  useEffect(() => {
    void dispatch(loadDriverLocations(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadDriverLocations(filters));
  }

  // Find the selected row (or fall back to the first row).
  let selectedRow: DriverLatestLocation | null = null;
  for (const row of rows) {
    if (row.driver_id === selectedDriverId) {
      selectedRow = row;
    }
  }
  if (selectedRow === null && rows.length > 0) {
    selectedRow = rows[0];
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={error} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No driver locations found." />;
  } else {
    tableBody = rows.map((row) => {
      let isSelected = false;
      if (selectedRow !== null && selectedRow.driver_id === row.driver_id) {
        isSelected = true;
      }

      return (
        <ClickableRow
          key={row.driver_id}
          href={`/Drivers/${row.driver_id}`}
          selected={isSelected}
          showArrow={false}
        >
          <TableCell>
            <div className="flex flex-col">
              <Link
                to="/Drivers/$driverId"
                params={{ driverId: row.driver_id }}
                className="font-medium hover:underline"
              >
                {row.full_name}
              </Link>
              <span className="text-xs text-muted-foreground">{row.phone}</span>
            </div>
          </TableCell>
          <TableCell>
            <StatusBadge value={row.driver_status} />
          </TableCell>
          <TableCell>
            <StatusBadge value={getSignalStatus(row.recorded_at)} />
          </TableCell>
          <TableCell title={formatDateTime(row.recorded_at)}>
            {describeLastSeen(row.recorded_at)}
          </TableCell>
          <TableCell>{showValue(row.speed_kmh)} km/h</TableCell>
          <TableCell className="text-right">
            <Button variant="outline" size="sm" onClick={() => setSelectedDriverId(row.driver_id)}>
              Show on map
            </Button>
          </TableCell>
        </ClickableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Driver locations"
        description="Where each driver's phone last reported its position. Drivers silent for 15 minutes show as offline."
        actions={
          <Button variant="outline" onClick={reloadTable}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <TableCard
          toolbar={
            <>
              <SearchInput
                value={filters.search}
                placeholder="Search name or phone"
                onSearch={(text) => dispatch(setDriverLocationsSearch(text))}
              />
              <FilterSelect
                label="Filter by driver status"
                value={filters.status}
                options={DRIVER_STATUS_FILTER_OPTIONS}
                onChange={(value) => dispatch(setDriverLocationsStatusFilter(value))}
              />
            </>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Signal</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead>Speed</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{tableBody}</TableBody>
          </Table>

          <TablePagination
            page={filters.page}
            total={total}
            onPageChange={(page) => dispatch(setDriverLocationsPage(page))}
          />
        </TableCard>

        <InfoCard title={selectedRow === null ? "Map" : `Map: ${selectedRow.full_name}`}>
          {selectedRow === null && (
            <p className="text-sm text-muted-foreground">Pick a driver to see them on the map.</p>
          )}
          {selectedRow !== null && (
            <LocationMap
              label={selectedRow.full_name}
              latitude={selectedRow.latitude}
              longitude={selectedRow.longitude}
            />
          )}
        </InfoCard>
      </div>
    </>
  );
}
