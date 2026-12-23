// ---------------------------------------------------------------------
// Car complaints page: problems customers reported with a car.
// Click a row to open the complaint.
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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
import { formatDate } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  loadComplaints,
  setComplaintsPage,
  setComplaintsPriorityFilter,
  setComplaintsSearch,
  setComplaintsStatusFilter,
} from "@/store/slices/complaintsSlice";
import type { ComplaintRow } from "@/services/complaintsService";
import {
  COMPLAINT_PRIORITY_FILTER_OPTIONS,
  COMPLAINT_STATUS_FILTER_OPTIONS,
} from "@/features/complaints/complaintOptions";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Cars/Complaints")({
  beforeLoad: () => requirePermission("complaints.read"),
  component: CarComplaintsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

// The plate shown in the "Car" column.
function getCarPlate(complaint: ComplaintRow): string {
  if (complaint.car !== null) {
    return complaint.car.plate_number;
  }
  return "—";
}

// The name shown in the "Reported by" column.
function getReporterName(complaint: ComplaintRow): string {
  if (complaint.user !== null) {
    return complaint.user.full_name;
  }
  return "—";
}

function CarComplaintsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.complaints,
  );

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadComplaints(filters));
  }, [dispatch, filters]);

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No complaints match these filters." />
    );
  } else {
    tableBody = rows.map((complaint) => (
      <ClickableRow key={complaint.id} href={`/Complaints/${complaint.id}`}>
        <TableCell>
          <Link
            to="/Complaints/$complaintId"
            params={{ complaintId: complaint.id }}
            className="font-medium hover:underline"
          >
            {complaint.title}
          </Link>
        </TableCell>
        <TableCell>{getCarPlate(complaint)}</TableCell>
        <TableCell className="text-muted-foreground">{getReporterName(complaint)}</TableCell>
        <TableCell>
          <StatusBadge value={complaint.priority} />
        </TableCell>
        <TableCell>
          <StatusBadge value={complaint.status} />
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(complaint.created_at)}</TableCell>
      </ClickableRow>
    ));
  }

  return (
    <>
      <PageHeader title="Car complaints" description="Problems customers reported with a car." />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search by title"
              onSearch={(text) => dispatch(setComplaintsSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={COMPLAINT_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setComplaintsStatusFilter(value))}
            />
            <FilterSelect
              label="Filter by priority"
              value={filters.priority}
              options={COMPLAINT_PRIORITY_FILTER_OPTIONS}
              onChange={(value) => dispatch(setComplaintsPriorityFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Car</TableHead>
              <TableHead>Reported by</TableHead>
              <TableHead>Priority</TableHead>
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
          onPageChange={(page) => dispatch(setComplaintsPage(page))}
        />
      </TableCard>
    </>
  );
}
