// ---------------------------------------------------------------------
// Shapes of the rows we read from Supabase.
// One interface per table. Keep these in step with supabase/migrations.
// ---------------------------------------------------------------------

// ----- Admin access -----

export interface Role {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  key: string;
  group_name: string;
  description: string;
}

export interface RolePermission {
  role_id: string;
  permission_id: string;
}

export type AdminStatus = "pending" | "active" | "suspended";

export interface Admin {
  id: string;
  email: string;
  full_name: string;
  role_id: string | null;
  status: AdminStatus;
  created_at: string;
  updated_at: string;
}

// ----- Users -----

export type UserStatus = "active" | "suspended" | "banned";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

export interface AppUser {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  status: UserStatus;
  verification_status: VerificationStatus;
  created_at: string;
  updated_at: string;
}

export type DocumentType = "national_id" | "passport" | "driving_license";
export type VerificationRequestStatus = "pending" | "approved" | "rejected";

export interface VerificationRequest {
  id: string;
  user_id: string;
  document_type: DocumentType;
  document_number: string;
  document_url: string | null;
  status: VerificationRequestStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

// ----- Cars and drivers -----

export type CarStatus = "available" | "in_use" | "maintenance" | "inactive";

export interface Car {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  year: number;
  color: string | null;
  seats: number;
  vin: string | null;
  status: CarStatus;
  created_at: string;
  updated_at: string;
}

export type DriverStatus = "pending" | "active" | "inactive" | "suspended";

export interface Driver {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  license_number: string;
  license_expiry: string;
  car_id: string | null;
  status: DriverStatus;
  rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface CarLatestLocation {
  car_id: string;
  plate_number: string;
  make: string;
  model: string;
  car_status: CarStatus;
  latitude: number;
  longitude: number;
  speed_kmh: number | null;
  recorded_at: string;
}

export interface DriverLatestLocation {
  driver_id: string;
  full_name: string;
  phone: string;
  driver_status: DriverStatus;
  latitude: number;
  longitude: number;
  speed_kmh: number | null;
  recorded_at: string;
}

// ----- Operations -----

export type ComplaintSubject = "car" | "driver";
export type ComplaintPriority = "low" | "medium" | "high" | "urgent";
export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";

export interface Complaint {
  id: string;
  subject_type: ComplaintSubject;
  car_id: string | null;
  driver_id: string | null;
  user_id: string | null;
  title: string;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assigned_admin_id: string | null;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type CarQueryStatus = "open" | "answered" | "closed";

export interface CarQuery {
  id: string;
  car_id: string | null;
  user_id: string | null;
  subject: string;
  message: string;
  status: CarQueryStatus;
  answer: string | null;
  answered_by: string | null;
  answered_at: string | null;
  created_at: string;
  updated_at: string;
}

export type NotificationAudience =
  | "all_users"
  | "all_drivers"
  | "admins"
  | "single_user"
  | "single_driver";
export type NotificationStatus = "draft" | "sent";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  audience: NotificationAudience;
  user_id: string | null;
  driver_id: string | null;
  status: NotificationStatus;
  created_by: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AuditAction = "insert" | "update" | "delete";

export interface AuditLog {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  action: AuditAction;
  table_name: string;
  record_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

// ---------------------------------------------------------------------
// Shared list types used by every service and Redux slice.
// ---------------------------------------------------------------------

// How many rows each table page shows.
export const PAGE_SIZE = 10;

// What every "load a page of rows" request returns.
export interface PagedResult<RowType> {
  rows: RowType[];
  total: number;
}

// The loading state every list slice uses.
export type LoadStatus = "idle" | "loading" | "succeeded" | "failed";
