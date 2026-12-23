// ---------------------------------------------------------------------
// The list page used by both "Car complaints" and "Driver complaints".
// subjectType decides which complaints are shown and which column
// (car plate or driver name) appears in the table.
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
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
import { useAppDispatch, useAppSelector } from "@/Redux/hooks";
import {
  loadComplaints,
  setComplaintsPage,
  setComplaintsPriorityFilter,
  setComplaintsSearch,
  setComplaintsStatusFilter,
} from "@/Redux/slices/complaintsSlice";
import type { ComplaintRow } from "@/services/complaintsService";
import type { ComplaintSubject } from "@/types/database";
import {
  COMPLAINT_PRIORITY_FILTER_OPTIONS,
  COMPLAINT_STATUS_FILTER_OPTIONS,
} from "./complaintOptions";

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

// The name shown in the "Car" or "Driver" column for one complaint.
function getSubjectName(complaint: ComplaintRow): string {
  if (complaint.subject_type === "car" && complaint.car !== null) {
    return complaint.car.plate_number;
  }
  if (complaint.subject_type === "driver" && complaint.driver !== null) {
    return complaint.driver.full_name;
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

interface ComplaintsListPageProps {
  subjectType: ComplaintSubject;
}

export function ComplaintsListPage({ subjectType }: ComplaintsListPageProps) {
  const dispatch = useAppDispatch();
  // Pick the car or driver part of the complaints state.
  const list = useAppSelector((state) => state.complaints[subjectType]);
  const { rows, total, loadStatus, error, filters } = list;

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadComplaints({ subjectType: subjectType, filters: filters }));
  }, [dispatch, subjectType, filters]);

  // Text that changes between the car and driver versions of the page.
  let title = "Car complaints";
  let description = "Problems customers reported with a car.";
  let subjectColumn = "Car";
  if (subjectType === "driver") {
    title = "Driver complaints";
    description = "Problems customers reported with a driver.";
    subjectColumn = "Driver";
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={error} isError />;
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
        <TableCell>{getSubjectName(complaint)}</TableCell>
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
      <PageHeader title={title} description={description} />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search by title"
              onSearch={(text) =>
                dispatch(setComplaintsSearch({ subjectType: subjectType, value: text }))
              }
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={COMPLAINT_STATUS_FILTER_OPTIONS}
              onChange={(value) =>
                dispatch(setComplaintsStatusFilter({ subjectType: subjectType, value: value }))
              }
            />
            <FilterSelect
              label="Filter by priority"
              value={filters.priority}
              options={COMPLAINT_PRIORITY_FILTER_OPTIONS}
              onChange={(value) =>
                dispatch(setComplaintsPriorityFilter({ subjectType: subjectType, value: value }))
              }
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>{subjectColumn}</TableHead>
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
          onPageChange={(page) =>
            dispatch(setComplaintsPage({ subjectType: subjectType, page: page }))
          }
        />
      </TableCard>
    </>
  );
}
