// ---------------------------------------------------------------------
// Data for the charts on the Home dashboard.
// Each function reads one of the small summary views made in
// supabase/migrations/20261223000500_dashboard_views.sql, so the
// database adds up the numbers and we only download the totals.
// Each function takes `allowed`: when the admin's role may not read
// that data, it returns an empty list without asking the database.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";

// One day on a line or bar chart, e.g. { day: "2026-12-23", total: 4 }.
export interface DailyTotal {
  day: string;
  total: number;
}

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

// Postgres sends a date as "2026-12-23". Keep just that part, in case a
// full timestamp like "2026-12-23T00:00:00" comes back instead.
function keepDatePart(dateText: string): string {
  return dateText.slice(0, 10);
}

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

// New users per day for the last 30 days (oldest day first).
export async function fetchDailySignups(allowed: boolean): Promise<DailyTotal[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("dashboard_daily_signups")
    .select("day, total")
    .order("day", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as DailyTotal[];
  const days: DailyTotal[] = [];
  for (const row of rows) {
    days.push({ day: keepDatePart(row.day), total: row.total });
  }
  return days;
}

// Complaints opened per day for the last 30 days (oldest day first).
export async function fetchDailyComplaints(allowed: boolean): Promise<DailyTotal[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("dashboard_daily_complaints")
    .select("day, total")
    .order("day", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as DailyTotal[];
  const days: DailyTotal[] = [];
  for (const row of rows) {
    days.push({ day: keepDatePart(row.day), total: row.total });
  }
  return days;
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

// Money taken per day for the last 30 days (oldest day first): paid
// payments, minus refunds. A day with more refunds than payments is
// below 0.
export async function fetchDailyRevenue(allowed: boolean): Promise<DailyTotal[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("dashboard_daily_revenue")
    .select("day, total")
    .order("day", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as DailyTotal[];
  const days: DailyTotal[] = [];
  for (const row of rows) {
    days.push({ day: keepDatePart(row.day), total: row.total });
  }
  return days;
}
