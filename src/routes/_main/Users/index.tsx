// ---------------------------------------------------------------------
// All users page: searchable, filterable, paginated table of customers.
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
import { ArrowColumnHead, ClickableRow } from "@/components/shared/ClickableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { UserFormDialog } from "@/features/users/UserFormDialog";
import {
  USER_STATUS_FILTER_OPTIONS,
  VERIFICATION_FILTER_OPTIONS,
} from "@/features/users/userOptions";
import { formatDate, showValue } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadUsers,
  setUsersPage,
  setUsersSearch,
  setUsersStatusFilter,
  setUsersVerificationFilter,
} from "@/store/slices/usersSlice";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Users/")({
  beforeLoad: () => requirePermission("users.read"),
  component: UsersPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

function UsersPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector((state) => state.users);
  const canEdit = useHasPermission("users.write");
  const [formOpen, setFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadUsers(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadUsers(filters));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No users match these filters." />;
  } else {
    tableBody = rows.map((user) => (
      <ClickableRow key={user.id} href={`/Users/${user.id}`}>
        <TableCell>
          <Link
            to="/Users/$userId"
            params={{ userId: user.id }}
            className="font-medium hover:underline"
          >
            {user.full_name}
          </Link>
        </TableCell>
        <TableCell className="text-muted-foreground">{user.email}</TableCell>
        <TableCell>{showValue(user.city)}</TableCell>
        <TableCell>
          <StatusBadge value={user.status} />
        </TableCell>
        <TableCell>
          <StatusBadge value={user.verification_status} />
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(user.created_at)}</TableCell>
      </ClickableRow>
    ));
  }

  return (
    <>
      <PageHeader
        title="All users"
        description="Customers who use the Flux app."
        actions={
          canEdit && (
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add user
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search name or email"
              onSearch={(text) => dispatch(setUsersSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={USER_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setUsersStatusFilter(value))}
            />
            <FilterSelect
              label="Filter by verification"
              value={filters.verification}
              options={VERIFICATION_FILTER_OPTIONS}
              onChange={(value) => dispatch(setUsersVerificationFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Verification</TableHead>
              <TableHead>Joined</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setUsersPage(page))}
        />
      </TableCard>

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        user={null}
        onSaved={reloadTable}
      />
    </>
  );
}
