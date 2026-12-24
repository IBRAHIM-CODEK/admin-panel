// ---------------------------------------------------------------------
// The Archive: nothing in Flux is deleted for good.
//
// "Delete" anywhere in the panel calls archiveRecord(). The database
// keeps the row and marks it archived (deleted_at), and lists hide it.
// Admins with "archive.manage" see archived records on the Archive page
// and can restore them. See the migration
// supabase/migrations/20261224000300_archive_instead_of_delete.sql.
//
// List queries skip archived rows with: .is("deleted_at", null)
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";

// The tables that have an archive (the same list as in the migration).
export type ArchivableTable =
  | "users"
  | "cars"
  | "branches"
  | "complaints"
  | "car_queries"
  | "notifications"
  | "maintenance_records"
  | "roles"
  | "admins"
  | "verification_documents"
  | "staff";

export const ARCHIVABLE_TABLES: ArchivableTable[] = [
  "users",
  "cars",
  "branches",
  "complaints",
  "car_queries",
  "notifications",
  "maintenance_records",
  "roles",
  "admins",
  "verification_documents",
  "staff",
];

// Is this table one with an archive? (Used by generic helpers that
// count rows in any table.)
export function isArchivableTable(tableName: string): boolean {
  return ARCHIVABLE_TABLES.some((table) => table === tableName);
}

// "Delete": moves one record to the Archive. The reason is required and
// kept in the audit log. Throws if the admin may not delete it.
export async function archiveRecord(
  table: ArchivableTable,
  recordId: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .rpc("archive_record", { target_table: table, record_id: recordId })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// Brings an archived record back. Needs "archive.manage" and a reason.
export async function restoreArchivedRecord(
  table: ArchivableTable,
  recordId: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .rpc("restore_archived", { target_table: table, record_id: recordId })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// One row on the Archive page.
export interface ArchivedRecord {
  table_name: ArchivableTable;
  record_id: string;
  label: string;
  deleted_at: string;
  deleted_by: string | null;
  deleted_by_name: string | null;
  reason: string | null;
  total_count: number;
}

export interface ArchiveFilters {
  // "all" or one table
  table: ArchivableTable | "all";
  search: string;
  // 1 = the first page
  page: number;
}

// One page of archived records, newest first.
export async function fetchArchivedRecords(
  filters: ArchiveFilters,
): Promise<PagedResult<ArchivedRecord>> {
  let targetTable: ArchivableTable | null = null;
  if (filters.table !== "all") {
    targetTable = filters.table;
  }

  const { data, error } = await supabase.rpc("archived_records", {
    target_table: targetTable,
    search: filters.search.trim(),
    page_size: PAGE_SIZE,
    page_offset: (filters.page - 1) * PAGE_SIZE,
  });
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as ArchivedRecord[];
  let total = 0;
  if (rows.length > 0) {
    total = Number(rows[0].total_count);
  }
  return { rows: rows, total: total };
}
