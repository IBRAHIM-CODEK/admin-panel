// ---------------------------------------------------------------------
// Staff page: the people who work at the branches but don't use the
// panel (drivers, mechanics, cleaners, counter agents...). Filter by
// branch, job, employment type and status. Click on a person to see
// and edit their details.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { EXPIRY_WARNING_DAYS } from "@/features/cars/carExpiry";
import { StaffFormDialog } from "@/features/staff/StaffFormDialog";
import {
  EMPLOYMENT_TYPE_FILTER_OPTIONS,
  getEmploymentTypeLabel,
  getStaffJobLabel,
  STAFF_JOB_FILTER_OPTIONS,
  STAFF_STATUS_FILTER_OPTIONS,
} from "@/features/staff/staffOptions";
import { getErrorMessage } from "@/lib/errors";
import { daysUntil, formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchOpenBranches } from "@/services/branchesService";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import { loadStaff, setStaffFilter, setStaffPage } from "@/store/slices/staffSlice";
import type { Branch } from "@/types/database";
import type { SelectOption } from "@/types/options";

export const Route = createFileRoute("/_main/Staff/")({
  beforeLoad: () => requirePermission("staff.read"),
  component: StaffPage,
});

const COLUMN_COUNT = 6;

function buildBranchFilterOptions(branches: Branch[]): SelectOption[] {
  const options: SelectOption[] = [
    { value: "", label: "All branches" },
    { value: "none", label: "No single branch" },
  ];
  for (const branch of branches) {
    options.push({ value: branch.id, label: branch.name });
  }
  return options;
}

function StaffPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector((state) => state.staff);
  const canEdit = useHasPermission("staff.write");
  const [formOpen, setFormOpen] = useState(false);
  const [branches, setBranches] = useState<Branch[]>([]);

  useEffect(() => {
    void dispatch(loadStaff(filters));
  }, [dispatch, filters]);

  useEffect(() => {
    fetchOpenBranches()
      .then(setBranches)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No staff match these filters." />;
  } else {
    tableBody = rows.map((member) => {
      let contact = "No contact details";
      if (member.email !== null) {
        contact = member.email;
      } else if (member.phone !== null) {
        contact = member.phone;
      }

      let branchName = "No single branch";
      if (member.branch !== null) {
        branchName = member.branch.name;
      }

      // The end date in amber when it is within 30 days (or passed).
      let endLine = null;
      if (member.end_date !== null && member.status !== "left") {
        let endClass = "text-muted-foreground";
        if (daysUntil(member.end_date) <= EXPIRY_WARNING_DAYS) {
          endClass = "font-medium text-amber-600 dark:text-amber-400";
        }
        endLine = <div className={`text-xs ${endClass}`}>Ends {formatDate(member.end_date)}</div>;
      }

      return (
        <LinkRow key={member.id} href={`/Staff/${member.id}`}>
          <TableCell>
            <Link
              to="/Staff/$staffId"
              params={{ staffId: member.id }}
              className="font-medium hover:underline"
            >
              {member.full_name}
            </Link>
            <div className="text-xs text-muted-foreground">{contact}</div>
          </TableCell>
          <TableCell className="whitespace-normal">
            <div>{getStaffJobLabel(member.job)}</div>
            {member.duties !== null && (
              <div className="line-clamp-1 text-xs text-muted-foreground">{member.duties}</div>
            )}
          </TableCell>
          <TableCell className="whitespace-normal">{branchName}</TableCell>
          <TableCell className="whitespace-normal">
            <div>{getEmploymentTypeLabel(member.employment_type)}</div>
            {endLine}
          </TableCell>
          <TableCell>
            <StatusBadge value={member.status} />
          </TableCell>
        </LinkRow>
      );
    });
  }

  let actions = null;
  if (canEdit) {
    actions = (
      <Button onClick={() => setFormOpen(true)}>
        <PlusIcon />
        Add staff
      </Button>
    );
  }

  return (
    <>
      <PageHeader
        title="Staff"
        description="Workers at the branches who don't use the panel: drivers, mechanics, cleaners and the desk. Click on a person to see their details."
        actions={actions}
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search name, email or phone"
              onSearch={(text) => dispatch(setStaffFilter({ name: "search", value: text }))}
            />
            <FilterSelect
              label="Filter by branch"
              value={filters.branchId}
              options={buildBranchFilterOptions(branches)}
              onChange={(value) => dispatch(setStaffFilter({ name: "branchId", value: value }))}
            />
            <FilterSelect
              label="Filter by job"
              value={filters.job}
              options={STAFF_JOB_FILTER_OPTIONS}
              onChange={(value) => dispatch(setStaffFilter({ name: "job", value: value }))}
            />
            <FilterSelect
              label="Filter by employment type"
              value={filters.employmentType}
              options={EMPLOYMENT_TYPE_FILTER_OPTIONS}
              onChange={(value) =>
                dispatch(setStaffFilter({ name: "employmentType", value: value }))
              }
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={STAFF_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setStaffFilter({ name: "status", value: value }))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Job</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Employment</TableHead>
              <TableHead>Status</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>
        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setStaffPage(page))}
        />
      </TableCard>

      {canEdit && formOpen && (
        <StaffFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          member={null}
          onSaved={() => void dispatch(loadStaff(filters))}
        />
      )}
    </>
  );
}
