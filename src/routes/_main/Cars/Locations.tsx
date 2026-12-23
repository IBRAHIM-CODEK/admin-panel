// ---------------------------------------------------------------------
// Car locations page: the newest GPS point of every car, with a map of
// the car you select in the table.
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
import { TableCard } from "@/components/shared/TableCard";
import { InfoCard } from "@/components/shared/InfoCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { LocationMap } from "@/features/locations/LocationMap";
import { CAR_STATUS_FILTER_OPTIONS } from "@/features/locations/locationOptions";
import { describeLastSeen, getSignalStatus } from "@/features/locations/lastSeen";
import { formatDateTime, showValue } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  loadCarLocations,
  setCarLocationsPage,
  setCarLocationsSearch,
  setCarLocationsStatusFilter,
} from "@/store/slices/carLocationsSlice";
import type { CarLatestLocation } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Cars/Locations")({
  beforeLoad: () => requirePermission("locations.read"),
  component: CarLocationsPage,
});

const COLUMN_COUNT = 6;

function CarLocationsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.carLocations,
  );

  // The car shown on the map. If nothing is picked, show the first row.
  const [selectedCarId, setSelectedCarId] = useState("");

  useEffect(() => {
    void dispatch(loadCarLocations(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadCarLocations(filters));
  }

  // Find the selected row (or fall back to the first row).
  let selectedRow: CarLatestLocation | null = null;
  for (const row of rows) {
    if (row.car_id === selectedCarId) {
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
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No car locations found." />;
  } else {
    tableBody = rows.map((row) => {
      let isSelected = false;
      if (selectedRow !== null && selectedRow.car_id === row.car_id) {
        isSelected = true;
      }

      return (
        <ClickableRow
          key={row.car_id}
          href={`/Cars/${row.car_id}`}
          selected={isSelected}
          showArrow={false}
        >
          <TableCell>
            <div className="flex flex-col">
              <Link
                to="/Cars/$carId"
                params={{ carId: row.car_id }}
                className="font-medium hover:underline"
              >
                {row.plate_number}
              </Link>
              <span className="text-xs text-muted-foreground">
                {row.make} {row.model}
              </span>
            </div>
          </TableCell>
          <TableCell>
            <StatusBadge value={row.car_status} />
          </TableCell>
          <TableCell>
            <StatusBadge value={getSignalStatus(row.recorded_at)} />
          </TableCell>
          <TableCell title={formatDateTime(row.recorded_at)}>
            {describeLastSeen(row.recorded_at)}
          </TableCell>
          <TableCell>{showValue(row.speed_kmh)} km/h</TableCell>
          <TableCell className="text-right">
            <Button variant="outline" size="sm" onClick={() => setSelectedCarId(row.car_id)}>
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
        title="Car locations"
        description="Where each car last reported its position. Cars silent for 15 minutes show as offline."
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
                placeholder="Search plate, make or model"
                onSearch={(text) => dispatch(setCarLocationsSearch(text))}
              />
              <FilterSelect
                label="Filter by car status"
                value={filters.status}
                options={CAR_STATUS_FILTER_OPTIONS}
                onChange={(value) => dispatch(setCarLocationsStatusFilter(value))}
              />
            </>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Car</TableHead>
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
            onPageChange={(page) => dispatch(setCarLocationsPage(page))}
          />
        </TableCard>

        <InfoCard title={selectedRow === null ? "Map" : `Map: ${selectedRow.plate_number}`}>
          {selectedRow === null && (
            <p className="text-sm text-muted-foreground">Pick a car to see it on the map.</p>
          )}
          {selectedRow !== null && (
            <LocationMap
              label={selectedRow.plate_number}
              latitude={selectedRow.latitude}
              longitude={selectedRow.longitude}
            />
          )}
        </InfoCard>
      </div>
    </>
  );
}
