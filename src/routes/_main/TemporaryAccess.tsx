// ---------------------------------------------------------------------
// Temporary access page (super admin only): give an admin extra pages or
// features for a while, see what is running, and take it back early.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { GiveTemporaryAccessDialog } from "@/features/temporaryAccess/GiveTemporaryAccessDialog";
import {
  getTemporaryAccessStatus,
  TEMPORARY_ACCESS_FILTER_OPTIONS,
} from "@/features/temporaryAccess/temporaryAccessOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { requireSuperAdmin } from "@/lib/routeGuards";
import { fetchTemporaryAccess, takeBackTemporaryAccess } from "@/services/temporaryAccessService";
import type { TemporaryAccessFilter, TemporaryAccessRow } from "@/services/temporaryAccessService";

export const Route = createFileRoute("/_main/TemporaryAccess")({
  beforeLoad: () => requireSuperAdmin(),
  component: TemporaryAccessPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 7;

function TemporaryAccessPage() {
  const [rows, setRows] = useState<TemporaryAccessRow[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<TemporaryAccessFilter>("current");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  async function loadRows() {
    setLoading(true);
    try {
      const result = await fetchTemporaryAccess(filter, page);
      setRows(result.rows);
      setTotal(result.total);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  // Load the table again whenever the filter or the page changes.
  useEffect(() => {
    // The linter can't see that loadRows only sets state after its await.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadRows();
    // loadRows only depends on filter and page.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, page]);

  function handleFilterChange(value: string) {
    if (value === "all") {
      setFilter("all");
    } else {
      setFilter("current");
    }
    setPage(1);
  }

  async function handleTakeBack(row: TemporaryAccessRow, reason: string) {
    try {
      await takeBackTemporaryAccess(row.id, reason);
      toast.success("Access taken back");
      void loadRows();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let tableBody;
  if (loading && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (errorMessage !== "") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No temporary access here." />;
  } else {
    tableBody = rows.map((row) => {
      const status = getTemporaryAccessStatus(row);

      let adminName = "—";
      if (row.admin !== null) {
        adminName = row.admin.full_name;
      }
      let accessText = "—";
      if (row.permission !== null) {
        accessText = row.permission.description;
      }
      let givenBy = "—";
      if (row.granted_by_admin !== null) {
        givenBy = row.granted_by_admin.full_name;
      }

      let endText = formatDateTime(row.ends_at);
      if (row.revoked_at !== null) {
        endText = formatDateTime(row.revoked_at) + " (taken back)";
      }

      let takeBackButton = null;
      if (status === "active") {
        takeBackButton = (
          <ConfirmDialog
            triggerLabel="Take back"
            title="Take this access back?"
            description={`${adminName} loses "${accessText}" straight away.`}
            confirmLabel="Take back"
            destructive
            onConfirm={(reason) => handleTakeBack(row, reason)}
          />
        );
      }

      return (
        <TableRow key={row.id}>
          <TableCell className="font-medium">{adminName}</TableCell>
          <TableCell>{accessText}</TableCell>
          <TableCell>{endText}</TableCell>
          <TableCell className="max-w-64 truncate">{row.reason}</TableCell>
          <TableCell>{givenBy}</TableCell>
          <TableCell>
            <StatusBadge value={status} />
          </TableCell>
          <TableCell className="text-right">{takeBackButton}</TableCell>
        </TableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Temporary access"
        description="Give an admin extra pages or features for a while. It ends by itself."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <PlusIcon />
            Give temporary access
          </Button>
        }
      />

      <TableCard
        toolbar={
          <FilterSelect
            label="Show"
            value={filter}
            options={TEMPORARY_ACCESS_FILTER_OPTIONS}
            onChange={handleFilterChange}
          />
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admin</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Until</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Given by</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination page={page} total={total} onPageChange={setPage} />
      </TableCard>

      {formOpen && (
        <GiveTemporaryAccessDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          onSaved={() => void loadRows()}
        />
      )}
    </>
  );
}
