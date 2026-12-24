// ---------------------------------------------------------------------
// All cars page: searchable, filterable, paginated table of vehicles.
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
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { CarFormDialog } from "@/features/cars/CarFormDialog";
import { CarStatusMenu } from "@/features/cars/CarStatusMenu";
import { CAR_ATTENTION_FILTER_OPTIONS } from "@/features/cars/carExpiry";
import {
  CAR_CATEGORY_FILTER_OPTIONS,
  CAR_STATUS_FILTER_OPTIONS,
  getCategoryLabel,
} from "@/features/cars/carOptions";
import { formatMoney } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadCars,
  setCarsAttentionFilter,
  setCarsPage,
  setCarsCategoryFilter,
  setCarsSearch,
  setCarsStatusFilter,
} from "@/store/slices/carsSlice";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Cars/")({
  beforeLoad: () => requirePermission("cars.read"),
  component: CarsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

function CarsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector((state) => state.cars);
  const canEdit = useHasPermission("cars.write");
  const [formOpen, setFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadCars(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadCars(filters));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No cars match these filters." />;
  } else {
    tableBody = rows.map((car) => (
      <LinkRow key={car.id} href={`/Cars/${car.id}`}>
        <TableCell>
          <Link
            to="/Cars/$carId"
            params={{ carId: car.id }}
            className="font-medium group-hover/row:underline"
          >
            {car.plate_number}
          </Link>
        </TableCell>
        <TableCell>
          {car.make} {car.model}
        </TableCell>
        <TableCell>{car.year}</TableCell>
        <TableCell>{getCategoryLabel(car.category)}</TableCell>
        <TableCell>{formatMoney(car.daily_rate)}</TableCell>
        <TableCell>
          <CarStatusMenu
            carId={car.id}
            plateNumber={car.plate_number}
            status={car.status}
            onChanged={reloadTable}
          />
        </TableCell>
      </LinkRow>
    ));
  }

  return (
    <>
      <PageHeader
        title="All cars"
        description="Vehicles in the Flux fleet."
        actions={
          canEdit && (
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add car
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search plate, make or model"
              onSearch={(text) => dispatch(setCarsSearch(text))}
            />
            <FilterSelect
              label="Filter by category"
              value={filters.category}
              options={CAR_CATEGORY_FILTER_OPTIONS}
              onChange={(value) => dispatch(setCarsCategoryFilter(value))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={CAR_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setCarsStatusFilter(value))}
            />
            <FilterSelect
              label="Show cars whose registration, insurance or service is due soon"
              value={filters.attention}
              options={CAR_ATTENTION_FILTER_OPTIONS}
              onChange={(value) => dispatch(setCarsAttentionFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plate</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Year</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price / day</TableHead>
              <TableHead>Status</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setCarsPage(page))}
        />
      </TableCard>

      <CarFormDialog open={formOpen} onOpenChange={setFormOpen} car={null} onSaved={reloadTable} />
    </>
  );
}
