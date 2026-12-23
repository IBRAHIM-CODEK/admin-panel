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

// ----- Branches -----

// A place where customers pick up and return cars.
export interface Branch {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  opening_hours: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ----- Cars -----

export type CarStatus = "available" | "in_use" | "maintenance" | "inactive";
export type CarCategory = "economy" | "compact" | "midsize" | "suv" | "van" | "luxury";
export type CarTransmission = "automatic" | "manual";
export type CarFuelType = "petrol" | "diesel" | "hybrid" | "electric";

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
  category: CarCategory;
  transmission: CarTransmission;
  fuel_type: CarFuelType;
  // Price per day in dollars, e.g. 89.
  daily_rate: number;
  odometer_km: number;
  // The branch the car normally lives at.
  branch_id: string | null;
  // Dates like "2027-03-01", or null if not entered.
  registration_expiry: string | null;
  insurance_expiry: string | null;
  // Photo for the customer website (https only).
  image_url: string | null;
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

// ----- Operations -----

export type ComplaintPriority = "low" | "medium" | "high" | "urgent";
export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";

export interface Complaint {
  id: string;
  car_id: string;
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

export type NotificationAudience = "all_users" | "admins" | "single_user";
export type NotificationStatus = "draft" | "sent";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  audience: NotificationAudience;
  user_id: string | null;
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
