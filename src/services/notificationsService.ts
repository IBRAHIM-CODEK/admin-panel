// ---------------------------------------------------------------------
// All database calls for the "notifications" table.
// created_by and sent_at are filled in by the database, so they are
// never sent from here (the table's column grants also forbid it).
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { AppNotification, AppVersionInUse, NotificationAudience } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// The most matches the "find a user" search shows.
const RECIPIENT_SEARCH_LIMIT = 8;

// A user id looks like 3b1f7bce-3b30-4780-810a-0efc5e8cedb1.
const USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The list also shows who a "One user" notification goes to.
const NOTIFICATION_SELECT = "*, user:users(full_name, email)";

// A notification as the list loads it.
export interface NotificationRow extends AppNotification {
  // The person, for "One user" notifications. null for other audiences.
  user: { full_name: string; email: string } | null;
}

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
// user_id is "" when the audience is not "One user".
// app_versions is [] and app_platform "" when it is not "App versions".
export interface NotificationInput {
  title: string;
  body: string;
  audience: NotificationAudience;
  user_id: string;
  app_versions: string[];
  // "ios", "android", or "" for both.
  app_platform: string;
}

// A person to pick for a "One user" notification.
export interface RecipientOption {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

// Load one page of notifications, newest first.
export async function fetchNotifications(
  filters: NotificationFilters,
): Promise<PagedResult<NotificationRow>> {
  let query = supabase.from("notifications").select(NOTIFICATION_SELECT, { count: "exact" });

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

  return { rows: data as NotificationRow[], total: total };
}

// Turn the form values into a database row. Each audience keeps only
// its own details (the database checks this too):
//   One user     -> user_id
//   App versions -> app_versions, and app_platform if one was picked
function toDatabaseRow(input: NotificationInput) {
  let userId: string | null = null;
  if (input.audience === "single_user") {
    userId = input.user_id;
  }

  let appVersions: string[] | null = null;
  let appPlatform: string | null = null;
  if (input.audience === "app_versions") {
    appVersions = input.app_versions;
    if (input.app_platform !== "") {
      appPlatform = input.app_platform;
    }
  }

  return {
    title: input.title.trim(),
    body: input.body.trim(),
    audience: input.audience,
    user_id: userId,
    app_versions: appVersions,
    app_platform: appPlatform,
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
// reason is why it was changed; it is kept in the audit log.
export async function updateNotification(
  notificationId: string,
  input: NotificationInput,
  reason: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .update(toDatabaseRow(input))
    .eq("id", notificationId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be edited.");
  }
}

// Mark a draft as sent. The database sets sent_at.
// note is kept in the audit log next to the change.
export async function sendNotification(notificationId: string, note: string): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .update({ status: "sent" })
    .eq("id", notificationId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(note));
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be sent.");
  }
}

// Delete a draft. Sent notifications are kept.
// reason is why it was deleted; it is kept in the audit log.
export async function deleteNotification(notificationId: string, reason: string): Promise<void> {
  const { data, error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("Only drafts can be deleted.");
  }
}

// Find users for a "One user" notification.
// A pasted user id finds exactly that user; anything else is looked
// for in the name, email and phone number.
export async function searchRecipients(text: string): Promise<RecipientOption[]> {
  const search = cleanSearchText(text);
  if (search === "") {
    return [];
  }

  let query = supabase.from("users").select("id, full_name, email, phone");
  if (USER_ID_PATTERN.test(search)) {
    query = query.eq("id", search);
  } else {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  const { data, error } = await query.order("full_name").limit(RECIPIENT_SEARCH_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as RecipientOption[];
}

// One user by id (to show who an existing draft goes to).
export async function fetchRecipient(userId: string): Promise<RecipientOption | null> {
  const { data, error } = await supabase
    .from("users")
    .select("id, full_name, email, phone")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as RecipientOption | null;
}

// Which app versions customers run, and on how many devices.
export async function fetchAppVersionsInUse(): Promise<AppVersionInUse[]> {
  const { data, error } = await supabase.from("app_versions_in_use").select("*");
  if (error) {
    throw new Error(error.message);
  }
  return data as AppVersionInUse[];
}
