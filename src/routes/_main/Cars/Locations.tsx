// ---------------------------------------------------------------------
// Car locations page: the newest GPS point of every car, with a map of
// the car you select in the table. Click a row to show that car on the
// map; click the plate to open the car's page.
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
import { SelectableRow } from "@/components/shared/SelectableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { InfoCard } from "@/components/shared/InfoCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { LocationMap } from "@/features/locations/LocationMap";
import { CAR_LOCATION_STATUS_FILTER_OPTIONS } from "@/features/locations/locationOptions";
import {
  OFFLINE_AFTER_MINUTES,
  describeLastSeen,
  getSignalStatus,
} from "@/features/locations/lastSeen";
import { formatDateTime, formatSpeed } from "@/lib/format";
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

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 5;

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
      break;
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
        <SelectableRow
          key={row.car_id}
          isSelected={isSelected}
          onClick={() => setSelectedCarId(row.car_id)}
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
          <TableCell>{formatSpeed(row.speed_kmh)}</TableCell>
        </SelectableRow>
      );
    });
  }

  let mapTitle = "Map";
  if (selectedRow !== null) {
    mapTitle = "Map: " + selectedRow.plate_number;
  }

  const pageDescription =
    "Where each car last reported its position. " +
    `Cars silent for ${OFFLINE_AFTER_MINUTES} minutes show as offline.`;

  return (
    <>
      <PageHeader
        title="Car locations"
        description={pageDescription}
        actions={
          <Button variant="outline" onClick={reloadTable}>
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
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
                options={CAR_LOCATION_STATUS_FILTER_OPTIONS}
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

        <InfoCard title={mapTitle}>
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
