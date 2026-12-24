// ---------------------------------------------------------------------
// Archive page: everything that was deleted. Nothing in Flux is deleted
// for good; "Delete" moves a record here. Restore brings it back.
// Only for admins with "archive.manage".
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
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
import { SearchInput } from "@/components/shared/SearchInput";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import {
  ARCHIVE_TABLE_FILTER_OPTIONS,
  ARCHIVE_TABLE_LABELS,
  getArchivedRecordLink,
} from "@/features/archive/archiveOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { restoreArchivedRecord } from "@/services/archiveService";
import type { ArchivableTable, ArchivedRecord } from "@/services/archiveService";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  loadArchive,
  setArchivePage,
  setArchiveSearch,
  setArchiveTableFilter,
} from "@/store/slices/archiveSlice";

export const Route = createFileRoute("/_main/Archive")({
  beforeLoad: () => requirePermission("archive.manage"),
  component: ArchivePage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

// What restoring does, per kind of record (shown in the Restore dialog).
function getRestoreDescription(record: ArchivedRecord): string {
  if (record.table_name === "admins") {
    return "They come back switched off. Turn them on again on the All admins page.";
  }
  return "It shows up in its lists again, exactly as it was when it was deleted.";
}

function ArchivePage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.archive,
  );

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadArchive(filters));
  }, [dispatch, filters]);

  async function handleRestore(record: ArchivedRecord, reason: string) {
    try {
      await restoreArchivedRecord(record.table_name, record.record_id, reason);
      toast.success(`${ARCHIVE_TABLE_LABELS[record.table_name]} restored`);
      void dispatch(loadArchive(filters));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow
        columns={COLUMN_COUNT}
        message="Nothing in the archive matches these filters."
      />
    );
  } else {
    tableBody = rows.map((record) => {
      // The name links to the record's own page, if it has one.
      let name = <span>{record.label}</span>;
      const link = getArchivedRecordLink(record.table_name, record.record_id);
      if (link !== null) {
        name = (
          <Link to={link} className="underline-offset-4 hover:underline">
            {record.label}
          </Link>
        );
      }

      let archivedBy = "—";
      if (record.deleted_by_name !== null) {
        archivedBy = record.deleted_by_name;
      }
      let reason = "—";
      if (record.reason !== null) {
        reason = record.reason;
      }

      return (
        <TableRow key={`${record.table_name}-${record.record_id}`}>
          <TableCell className="text-muted-foreground">
            {formatDateTime(record.deleted_at)}
          </TableCell>
          <TableCell>{ARCHIVE_TABLE_LABELS[record.table_name]}</TableCell>
          <TableCell className="max-w-56 truncate">{name}</TableCell>
          <TableCell>{archivedBy}</TableCell>
          <TableCell className="max-w-48 truncate" title={reason}>
            {reason}
          </TableCell>
          <TableCell className="text-right">
            <ConfirmDialog
              triggerLabel="Restore"
              title={`Restore "${record.label}"?`}
              description={getRestoreDescription(record)}
              confirmLabel="Restore"
              onConfirm={(restoreReason) => handleRestore(record, restoreReason)}
            />
          </TableCell>
        </TableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Archive"
        description="Deleted records. Nothing is deleted for good: Delete moves a record here, with who did it and why. Restore puts it back."
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search by name"
              onSearch={(text) => dispatch(setArchiveSearch(text))}
            />
            <FilterSelect
              label="Filter by type"
              value={filters.table}
              options={ARCHIVE_TABLE_FILTER_OPTIONS}
              onChange={(value) =>
                dispatch(setArchiveTableFilter(value as ArchivableTable | "all"))
              }
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Deleted</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Deleted by</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Restore</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setArchivePage(page))}
        />
      </TableCard>
    </>
  );
}
