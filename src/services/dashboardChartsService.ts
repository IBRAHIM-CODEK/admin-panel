// ---------------------------------------------------------------------
// Data for the "right now" charts on the Analytics page.
// Each function reads one of the small summary views made in
// supabase/migrations/20261223000500_dashboard_views.sql, so the
// database adds up the numbers and we only download the totals.
// Each function takes `allowed`: when the admin's role may not read
// that data, it returns an empty list without asking the database.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";

// One bar in a breakdown chart, e.g. { key: "in_use", total: 5 }.
export interface BreakdownTotal {
  key: string;
  total: number;
}

// Row shapes the views return.
interface CarStatusRow {
  status: string;
  total: number;
}
interface PriorityRow {
  priority: string;
  total: number;
}

// The order the bars appear in on the two breakdown charts.
const CAR_STATUS_ORDER = ["available", "in_use", "maintenance", "inactive"];
const PRIORITY_ORDER = ["urgent", "high", "medium", "low"];

// The view only has rows for values that exist. This puts the values in
// a fixed order and fills in 0 for any that are missing, so the chart
// always shows the same bars in the same place.
function fillBreakdown(keys: string[], totalsByKey: Map<string, number>): BreakdownTotal[] {
  const result: BreakdownTotal[] = [];
  for (const key of keys) {
    let total = totalsByKey.get(key);
    if (total === undefined) {
      total = 0;
    }
    result.push({ key: key, total: total });
  }
  return result;
}

// How many cars are in each status, in the order the chart shows them.
export async function fetchCarsByStatus(allowed: boolean): Promise<BreakdownTotal[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase.from("dashboard_cars_by_status").select("status, total");
  if (error) {
    throw new Error(error.message);
  }

  const totalsByKey = new Map<string, number>();
  for (const row of data as CarStatusRow[]) {
    totalsByKey.set(row.status, row.total);
  }
  return fillBreakdown(CAR_STATUS_ORDER, totalsByKey);
}

// Open and in-progress complaints by priority, most urgent first.
export async function fetchOpenComplaintsByPriority(allowed: boolean): Promise<BreakdownTotal[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("dashboard_open_complaints_by_priority")
    .select("priority, total");
  if (error) {
    throw new Error(error.message);
  }

  const totalsByKey = new Map<string, number>();
  for (const row of data as PriorityRow[]) {
    totalsByKey.set(row.priority, row.total);
  }
  return fillBreakdown(PRIORITY_ORDER, totalsByKey);
}
