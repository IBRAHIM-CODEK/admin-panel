// ---------------------------------------------------------------------
// Database calls for the audit log (read only).
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { AuditLog } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// The filters the Logs page can apply.
export interface AuditLogFilters {
  // Search the admin's email and the reason they gave.
  search: string;
  // "all" or a table name, e.g. "users"
  tableName: string;
  // "all" or insert / update / delete
  action: string;
  page: number;
}

// Load one page of log entries, newest first.
export async function fetchAuditLogs(filters: AuditLogFilters): Promise<PagedResult<AuditLog>> {
  let query = supabase.from("audit_logs").select("*", { count: "exact" });

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`actor_email.ilike.%${search}%,reason.ilike.%${search}%`);
  }

  if (filters.tableName !== "all") {
    query = query.eq("table_name", filters.tableName);
  }

  if (filters.action !== "all") {
    query = query.eq("action", filters.action);
  }

  // Only ask for the rows on this page.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("created_at", { ascending: false })
    // Rows with the same created_at are sorted by id, so a row never
    // shows on two pages (or on none).
    .order("id")
    .range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as AuditLog[], total: total };
}
