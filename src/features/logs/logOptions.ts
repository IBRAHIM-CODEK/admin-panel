// ---------------------------------------------------------------------
// Filter options for the Logs page. The table names are the tables
// that have an audit trigger (see supabase/migrations/..._audit_logs.sql).
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const LOG_TABLE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All tables" },
  { value: "users", label: "Users" },
  { value: "verification_requests", label: "Verification requests" },
  { value: "cars", label: "Cars" },
  { value: "maintenance_records", label: "Maintenance" },
  { value: "branches", label: "Branches" },
  { value: "bookings", label: "Bookings" },
  { value: "payments", label: "Payments" },
  { value: "complaints", label: "Complaints" },
  { value: "car_queries", label: "Car queries" },
  { value: "notifications", label: "Notifications" },
  { value: "admins", label: "Admins" },
  { value: "roles", label: "Roles" },
  { value: "role_permissions", label: "Role permissions" },
  { value: "temporary_access", label: "Temporary access" },
];

export const LOG_ACTION_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All actions" },
  { value: "insert", label: "Insert" },
  { value: "update", label: "Update" },
  { value: "delete", label: "Delete" },
  { value: "archive", label: "Archive" },
  { value: "restore", label: "Restore" },
];
