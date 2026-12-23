// ---------------------------------------------------------------------
// Car queries page: questions users ask about cars.
// Click a subject to read the full message and answer it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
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
import { CarQueryDialog, getCarPlate, getUserName } from "@/features/carQueries/CarQueryDialog";
import { CAR_QUERY_STATUS_FILTER_OPTIONS } from "@/features/carQueries/carQueryOptions";
import { formatDate } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  loadCarQueries,
  setCarQueriesPage,
  setCarQueriesSearch,
  setCarQueriesStatusFilter,
} from "@/store/slices/carQueriesSlice";
import type { CarQueryRow } from "@/services/carQueriesService";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Cars/Queries")({
  beforeLoad: () => requirePermission("queries.read"),
  component: CarQueriesPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

function CarQueriesPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.carQueries,
  );
  // The query shown in the pop-up (null = pop-up closed).
  const [selectedQuery, setSelectedQuery] = useState<CarQueryRow | null>(null);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadCarQueries(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadCarQueries(filters));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No queries match these filters." />
    );
  } else {
    tableBody = rows.map((carQuery) => (
      <ClickableRow key={carQuery.id} onOpen={() => setSelectedQuery(carQuery)} showArrow>
        <TableCell>
          <button
            type="button"
            className="font-medium hover:underline"
            onClick={() => setSelectedQuery(carQuery)}
          >
            {carQuery.subject}
          </button>
        </TableCell>
        <TableCell>{getCarPlate(carQuery)}</TableCell>
        <TableCell className="text-muted-foreground">{getUserName(carQuery)}</TableCell>
        <TableCell>
          <StatusBadge value={carQuery.status} />
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(carQuery.created_at)}</TableCell>
      </ClickableRow>
    ));
  }

  return (
    <>
      <PageHeader title="Car queries" description="Questions customers asked about cars." />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search by subject"
              onSearch={(text) => dispatch(setCarQueriesSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={CAR_QUERY_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setCarQueriesStatusFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Subject</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Asked by</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setCarQueriesPage(page))}
        />
      </TableCard>

      <CarQueryDialog
        carQuery={selectedQuery}
        onClose={() => setSelectedQuery(null)}
        onChanged={reloadTable}
      />
    </>
  );
}
