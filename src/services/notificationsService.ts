// ---------------------------------------------------------------------
// All database calls for the "notifications" table.
// created_by and sent_at are filled in by the database, so they are
// never sent from here (the table's column grants also forbid it).
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/database";
import type { AppNotification, NotificationAudience, PagedResult } from "@/types/database";

// The filters the Notifications page can apply.
export interface NotificationFilters {
  search: string;
  // "all", "draft" or "sent"
  status: string;
  // "all" or one of the audiences
  audience: string;
  page: number;
}

// The values the create/edit form sends.
// user_id / driver_id are "" when not needed.
export interface NotificationInput {
  title: string;
  body: string;
  audience: NotificationAudience;
  user_id: string;
  driver_id: string;
}

// A person to pick in the "send to one user/driver" dropdown.
export interface RecipientOption {
  id: string;
  full_name: string;
  email: string;
}

// Load one page of notifications, newest first.
export async function fetchNotifications(
  filters: NotificationFilters,
): Promise<PagedResult<AppNotification>> {
  let query = supabase.from("notifications").select("*", { count: "exact" });

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.ilike("title", `%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.audience !== "all") {
    query = query.eq("audience", filters.audience);
  }

  // Only ask for the rows on this page.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query.order("created_at", { ascending: false }).range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as AppNotification[], total: total };
}

// Turn the form values into a database row. Only the audience that
// targets one person keeps that person's id; everything else is null.
function toDatabaseRow(input: NotificationInput) {
  let userId: string | null = null;
  let driverId: string | null = null;

  if (input.audience === "single_user") {
    userId = input.user_id;
  }
  if (input.audience === "single_driver") {
    driverId = input.driver_id;
  }

  return {
    title: input.title.trim(),
    body: input.body.trim(),
    audience: input.audience,
    user_id: userId,
    driver_id: driverId,
  };
}

// Save a new draft.
export async function createNotification(input: NotificationInput): Promise<void> {
  const { error } = await supabase.from("notifications").insert(toDatabaseRow(input));
  if (error) {
    throw new Error(error.message);
  }
}

// Change a draft. Sent notifications cannot be changed.
export async function updateNotification(
  notificationId: string,
  input: NotificationInput,
): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .update(toDatabaseRow(input))
    .eq("id", notificationId)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be edited.");
  }
}

// Mark a draft as sent. The database sets sent_at.
export async function sendNotification(notificationId: string): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .update({ status: "sent" })
    .eq("id", notificationId)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be sent.");
  }
}

// Delete a draft. Sent notifications are kept.
export async function deleteNotification(notificationId: string): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be deleted.");
  }
}

// Up to 200 users for the "send to one user" dropdown, A to Z.
export async function fetchUserOptions(): Promise<RecipientOption[]> {
  const { data, error } = await supabase
    .from("users")
    .select("id, full_name, email")
    .order("full_name")
    .limit(200);
  if (error) {
    throw new Error(error.message);
  }
  return data as RecipientOption[];
}

// Up to 200 drivers for the "send to one driver" dropdown, A to Z.
export async function fetchDriverOptions(): Promise<RecipientOption[]> {
  const { data, error } = await supabase
    .from("drivers")
    .select("id, full_name, email")
    .order("full_name")
    .limit(200);
  if (error) {
    throw new Error(error.message);
  }
  return data as RecipientOption[];
}
