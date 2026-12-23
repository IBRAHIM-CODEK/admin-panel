// ---------------------------------------------------------------------
// Logs page: every insert, update and delete made on the main tables.
// Read only. Click a row to see exactly what changed.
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
import { LogDetailsDialog } from "@/features/logs/LogDetailsDialog";
import { LOG_ACTION_FILTER_OPTIONS, LOG_TABLE_FILTER_OPTIONS } from "@/features/logs/logOptions";
import { formatDateTime, formatLabel } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadAuditLogs,
  setAuditLogsActionFilter,
  setAuditLogsPage,
  setAuditLogsSearch,
  setAuditLogsTableFilter,
} from "@/store/slices/auditLogsSlice";
import type { AuditLog } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Logs")({
  beforeLoad: () => requirePermission("logs.read"),
  component: LogsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

function LogsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.auditLogs,
  );
  const canRead = useHasPermission("logs.read");

  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    if (!canRead) {
      return;
    }
    void dispatch(loadAuditLogs(filters));
  }, [dispatch, filters, canRead]);

  function openDetails(log: AuditLog) {
    setSelectedLog(log);
    setDetailsOpen(true);
  }

  if (!canRead) {
    return (
      <PageHeader
        title="Logs"
        description="You need the logs.read permission to view the audit log."
      />
    );
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No log entries match these filters." />
    );
  } else {
    tableBody = rows.map((log) => {
      let actor = "System";
      if (log.actor_email !== null) {
        actor = log.actor_email;
      }
      let recordId = "—";
      if (log.record_id !== null) {
        recordId = log.record_id;
      }

      return (
        <ClickableRow key={log.id} onOpen={() => openDetails(log)} showArrow focusable>
          <TableCell className="text-muted-foreground">{formatDateTime(log.created_at)}</TableCell>
          <TableCell>{actor}</TableCell>
          <TableCell>
            <StatusBadge value={log.action} />
          </TableCell>
          <TableCell>{formatLabel(log.table_name)}</TableCell>
          <TableCell className="max-w-40 truncate font-mono text-xs text-muted-foreground">
            {recordId}
          </TableCell>
        </ClickableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Logs"
        description="Every change made to the main tables, newest first. Click a row to see what changed."
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search admin email"
              onSearch={(text) => dispatch(setAuditLogsSearch(text))}
            />
            <FilterSelect
              label="Filter by table"
              value={filters.tableName}
              options={LOG_TABLE_FILTER_OPTIONS}
              onChange={(value) => dispatch(setAuditLogsTableFilter(value))}
            />
            <FilterSelect
              label="Filter by action"
              value={filters.action}
              options={LOG_ACTION_FILTER_OPTIONS}
              onChange={(value) => dispatch(setAuditLogsActionFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Admin</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Table</TableHead>
              <TableHead>Record</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setAuditLogsPage(page))}
        />
      </TableCard>

      <LogDetailsDialog open={detailsOpen} onOpenChange={setDetailsOpen} log={selectedLog} />
    </>
  );
}
