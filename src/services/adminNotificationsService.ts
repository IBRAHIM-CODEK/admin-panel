// ---------------------------------------------------------------------
// Database calls for the signed-in admin's own messages (the bell in
// the top bar), table "admin_notifications".
// The database writes these (for example when a complaint is assigned
// to someone); an admin can only read theirs and mark them read.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { supabase } from "@/lib/supabaseClient";
import type { AdminNotification } from "@/types/database";

// Ask the database to send any registration, insurance or service
// reminders that are due (to admins who can edit cars). Safe to call
// often: a reminder is never sent twice. Returns how many were sent.
export async function sendExpiryReminders(): Promise<number> {
  const { data, error } = await supabase.rpc("send_expiry_reminders");
  if (error) {
    throw new Error(error.message);
  }
  return data as number;
}

// How many messages the bell shows.
export const BELL_MESSAGE_LIMIT = 20;

// The newest messages for the signed-in admin.
// (Row Level Security only returns the admin's own rows.)
export async function fetchMyNotifications(): Promise<AdminNotification[]> {
  const { data, error } = await supabase
    .from("admin_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(BELL_MESSAGE_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as AdminNotification[];
}

// How many of the admin's messages are still unread.
export async function countMyUnreadNotifications(): Promise<number> {
  const { count, error } = await supabase
    .from("admin_notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

// Mark one message as read.
export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ read_at: dayjs().toISOString() })
    .eq("id", notificationId)
    .is("read_at", null);
  if (error) {
    throw new Error(error.message);
  }
}

// Mark every unread message as read.
export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ read_at: dayjs().toISOString() })
    .is("read_at", null);
  if (error) {
    throw new Error(error.message);
  }
}
