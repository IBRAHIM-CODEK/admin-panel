// ---------------------------------------------------------------------
// Names and links for the Archive page.
// ---------------------------------------------------------------------
import type { ArchivableTable } from "@/services/archiveService";
import type { SelectOption } from "@/types/options";

// What each archived table is called on screen.
export const ARCHIVE_TABLE_LABELS: Record<ArchivableTable, string> = {
  users: "Customer",
  cars: "Car",
  branches: "Branch",
  complaints: "Complaint",
  car_queries: "Car query",
  notifications: "Notification",
  maintenance_records: "Maintenance",
  roles: "Role",
  admins: "Admin",
  verification_documents: "Verification file",
  staff: "Staff member",
};

export const ARCHIVE_TABLE_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "Everything" },
  { value: "users", label: "Customers" },
  { value: "cars", label: "Cars" },
  { value: "branches", label: "Branches" },
  { value: "complaints", label: "Complaints" },
  { value: "car_queries", label: "Car queries" },
  { value: "notifications", label: "Notifications" },
  { value: "maintenance_records", label: "Maintenance" },
  { value: "roles", label: "Roles" },
  { value: "admins", label: "Admins" },
  { value: "verification_documents", label: "Verification files" },
  { value: "staff", label: "Staff" },
];

// The page that shows an archived record, for the tables that have one.
// null = no page of its own (it is shown inside another page).
export function getArchivedRecordLink(table: ArchivableTable, recordId: string): string | null {
  if (table === "users") {
    return `/Users/${recordId}`;
  }
  if (table === "cars") {
    return `/Cars/${recordId}`;
  }
  if (table === "complaints") {
    return `/Complaints/${recordId}`;
  }
  if (table === "staff") {
    return `/Staff/${recordId}`;
  }
  return null;
}
