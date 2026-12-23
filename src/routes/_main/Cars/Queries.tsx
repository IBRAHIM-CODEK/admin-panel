// ---------------------------------------------------------------------
// Car queries page: questions users ask about cars.
// Click a row to read the full message and answer it.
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
import { SelectableRow } from "@/components/shared/SelectableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { AddCarQueryDialog } from "@/features/carQueries/AddCarQueryDialog";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { CarQueryDialog } from "@/features/carQueries/CarQueryDialog";
import { getAskedByName, getCarPlate } from "@/features/carQueries/carQueryText";
import { CAR_QUERY_STATUS_FILTER_OPTIONS } from "@/features/carQueries/carQueryOptions";
import { formatDate } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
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
const COLUMN_COUNT = 5;

function CarQueriesPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.carQueries,
  );
  // The query shown in the pop-up (null = pop-up closed).
  const [selectedQuery, setSelectedQuery] = useState<CarQueryRow | null>(null);
  const canEdit = useHasPermission("queries.write");
  const [addOpen, setAddOpen] = useState(false);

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
      <SelectableRow key={carQuery.id} onClick={() => setSelectedQuery(carQuery)}>
        <TableCell className="font-medium">{carQuery.subject}</TableCell>
        <TableCell>{getCarPlate(carQuery)}</TableCell>
        <TableCell className="text-muted-foreground">{getAskedByName(carQuery)}</TableCell>
        <TableCell>
          <StatusBadge value={carQuery.status} />
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(carQuery.created_at)}</TableCell>
      </SelectableRow>
    ));
  }

  return (
    <>
      <PageHeader
        title="Car queries"
        description="Questions customers asked about cars."
        actions={
          canEdit && (
            <Button onClick={() => setAddOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add question
            </Button>
          )
        }
      />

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
        onSaved={reloadTable}
      />

      <AddCarQueryDialog open={addOpen} onOpenChange={setAddOpen} onSaved={reloadTable} />
    </>
  );
}
