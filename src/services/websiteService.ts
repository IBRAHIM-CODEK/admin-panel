// ---------------------------------------------------------------------
// What customers do on the website, for admins (Website activity page
// and the Website card on a customer's page).
//
// The website itself writes these rows through the database's site_*
// functions. Admins only read them here (needs "users.read").
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { supabase } from "@/lib/supabaseClient";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { CustomerActivity, WebsiteAccount } from "@/types/database";

// How many activity rows the customer page shows.
const CUSTOMER_ACTIVITY_LIMIT = 15;

export interface WebsiteActivityFilters {
  // "all" or one CustomerActivityKind
  kind: string;
  page: number;
}

// An activity row plus the customer's name.
export interface WebsiteActivityRow extends CustomerActivity {
  customer: { full_name: string; email: string; status: string } | null;
}

// The numbers at the top of the Website activity page.
export interface WebsiteSummary {
  // Customers with a website account.
  accounts: number;
  // Of those, seen on the website in the last 7 days.
  seenThisWeek: number;
  // Website booking requests still waiting for an admin. null when the
  // admin can't read bookings.
  waitingRequests: number | null;
}

export async function fetchWebsiteActivity(
  filters: WebsiteActivityFilters,
): Promise<PagedResult<WebsiteActivityRow>> {
  let query = supabase
    .from("customer_activity")
    .select("*, customer:users(full_name, email, status)", { count: "exact" });

  if (filters.kind !== "all") {
    query = query.eq("kind", filters.kind);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query.order("created_at", { ascending: false }).order("id").range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }
  return { rows: data as WebsiteActivityRow[], total: total };
}

// Counts one table with a filter, without loading the rows.
async function countRows(
  table: string,
  addFilters: (query: ReturnType<typeof startCount>) => ReturnType<typeof startCount>,
): Promise<number> {
  const { count, error } = await addFilters(startCount(table));
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

function startCount(table: string) {
  return supabase.from(table).select("*", { count: "exact", head: true });
}

export async function fetchWebsiteSummary(canReadBookings: boolean): Promise<WebsiteSummary> {
  const weekAgo = dayjs().subtract(7, "day").toISOString();

  let waitingRequest: Promise<number | null> = Promise.resolve(null);
  if (canReadBookings) {
    waitingRequest = countRows("bookings", (query) =>
      query.eq("source", "website").eq("status", "pending"),
    );
  }

  const [accounts, seenThisWeek, waitingRequests] = await Promise.all([
    countRows("website_accounts", (query) => query),
    countRows("website_accounts", (query) => query.gte("last_seen_at", weekAgo)),
    waitingRequest,
  ]);

  return { accounts, seenThisWeek, waitingRequests };
}

// The customer's website account, or null if they never used the website.
export async function fetchWebsiteAccount(userId: string): Promise<WebsiteAccount | null> {
  const { data, error } = await supabase
    .from("website_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as WebsiteAccount | null;
}

// The newest things one customer did on the website.
export async function fetchActivityForUser(userId: string): Promise<CustomerActivity[]> {
  const { data, error } = await supabase
    .from("customer_activity")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(CUSTOMER_ACTIVITY_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as CustomerActivity[];
}
