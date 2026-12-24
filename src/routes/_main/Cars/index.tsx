// ---------------------------------------------------------------------
// All cars page: search and filter the fleet, shown as a paged table or
// as a board with a column per status (drag a car to change its status).
// The page remembers which view the admin picked.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Columns3, PlusIcon, Rows3 } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CarBoard } from "@/features/cars/CarBoard";
import { CarFormDialog } from "@/features/cars/CarFormDialog";
import { CarStatusMenu } from "@/features/cars/CarStatusMenu";
import { CAR_ATTENTION_FILTER_OPTIONS } from "@/features/cars/carExpiry";
import {
  CAR_CATEGORY_FILTER_OPTIONS,
  CAR_STATUS_FILTER_OPTIONS,
  getCategoryLabel,
} from "@/features/cars/carOptions";
import { formatMoney } from "@/lib/format";
import { BOARD_CAR_LIMIT } from "@/services/carsService";
import type { CarsView } from "@/services/carsService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadCars,
  saveCarsView,
  setCarsAttentionFilter,
  setCarsPage,
  setCarsCategoryFilter,
  setCarsSearch,
  setCarsStatusFilter,
  setCarsView,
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

  function changeView(view: CarsView) {
    saveCarsView(view);
    dispatch(setCarsView(view));
  }

  const isBoard = filters.view === "board";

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
            <ToggleGroup
              aria-label="Show cars as"
              variant="outline"
              value={[filters.view]}
              onValueChange={(values: string[]) => {
                // Clicking the picked view again would leave none picked.
                if (values.length > 0) {
                  changeView(values[0] as CarsView);
                }
              }}
            >
              <ToggleGroupItem value="table" aria-label="Table view">
                <Rows3 aria-hidden="true" />
                Table
              </ToggleGroupItem>
              <ToggleGroupItem value="board" aria-label="Board view: drag cars between statuses">
                <Columns3 aria-hidden="true" />
                Board
              </ToggleGroupItem>
            </ToggleGroup>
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
            {!isBoard && (
              <FilterSelect
                label="Filter by status"
                value={filters.status}
                options={CAR_STATUS_FILTER_OPTIONS}
                onChange={(value) => dispatch(setCarsStatusFilter(value))}
              />
            )}
            <FilterSelect
              label="Show cars whose registration, insurance or service is due soon"
              value={filters.attention}
              options={CAR_ATTENTION_FILTER_OPTIONS}
              onChange={(value) => dispatch(setCarsAttentionFilter(value))}
            />
          </>
        }
      >
        {isBoard && (
          <CarBoardArea
            loading={loadStatus === "loading" && rows.length === 0}
            failed={loadStatus === "failed"}
            errorMessage={errorMessage}
            total={total}
          >
            <CarBoard cars={rows} canEdit={canEdit} onChanged={reloadTable} />
          </CarBoardArea>
        )}

        {!isBoard && (
          <>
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
          </>
        )}
      </TableCard>

      <CarFormDialog open={formOpen} onOpenChange={setFormOpen} car={null} onSaved={reloadTable} />
    </>
  );
}

interface CarBoardAreaProps {
  loading: boolean;
  failed: boolean;
  errorMessage: string;
  total: number;
  children: ReactNode;
}

// The board, or what to show instead while it loads or if it failed.
function CarBoardArea({ loading, failed, errorMessage, total, children }: CarBoardAreaProps) {
  if (loading) {
    return <Skeleton className="h-72 w-full rounded-3xl" />;
  }
  if (failed) {
    return <p className="text-sm text-destructive">{errorMessage}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {total > BOARD_CAR_LIMIT && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Showing the first {BOARD_CAR_LIMIT} of {total} cars. Search or filter to see the rest.
        </p>
      )}
      {children}
    </div>
  );
}
