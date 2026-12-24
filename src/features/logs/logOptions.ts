// ---------------------------------------------------------------------
// Filter options for the Logs page. The table names are the tables
// that have an audit trigger (see supabase/migrations/..._audit_logs.sql).
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const LOG_TABLE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All tables" },
  { value: "users", label: "Customers" },
  { value: "drivers", label: "Drivers" },
  { value: "verification_requests", label: "Verification requests" },
  { value: "verification_documents", label: "Verification files" },
  { value: "cars", label: "Cars" },
  { value: "maintenance_records", label: "Maintenance" },
  { value: "car_transfers", label: "Car transfers" },
  { value: "branches", label: "Branches" },
  { value: "branch_hours", label: "Branch opening hours" },
  { value: "staff", label: "Staff" },
  { value: "bookings", label: "Bookings" },
  { value: "booking_inspections", label: "Handover and return checks" },
  { value: "booking_charges", label: "Extra charges" },
  { value: "pricing_rules", label: "Pricing rules" },
  { value: "rental_settings", label: "Rental settings" },
  { value: "traffic_fines", label: "Fines" },
  { value: "payments", label: "Payments" },
  { value: "invoices", label: "Invoices" },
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

// What a table is called on screen, e.g. "booking_charges" -> "Extra charges".
export function getLogTableLabel(tableName: string): string {
  for (const option of LOG_TABLE_FILTER_OPTIONS) {
    if (option.value === tableName) {
      return option.label;
    }
  }
  return tableName;
}
