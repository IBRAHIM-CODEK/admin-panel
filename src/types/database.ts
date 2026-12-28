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
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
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

// An extra permission given to one admin for a while, on the Temporary
// access page. It stops working at ends_at, or earlier if revoked_at is set.
export interface TemporaryAccess {
  id: string;
  admin_id: string;
  permission_id: string;
  reason: string;
  starts_at: string;
  ends_at: string;
  granted_by: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  created_at: string;
  updated_at: string;
}

export type AdminStatus = "pending" | "active" | "suspended";

export interface Admin {
  id: string;
  email: string;
  full_name: string;
  role_id: string | null;
  status: AdminStatus;
  phone: string | null;
  job_title: string | null;
  // The branch they mostly work for. null = all branches / head office.
  branch_id: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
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
  // Driver licence. Needed (with date_of_birth) before a car is handed
  // over; the database checks it is valid until the car is due back.
  licence_number: string | null;
  licence_state: string | null;
  licence_expiry: string | null;
  date_of_birth: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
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

// A file attached to a verification request (a photo or scan of the
// document). The file itself is in the "verification-documents"
// storage bucket at storage_path.
export interface VerificationDocument {
  id: string;
  request_id: string;
  storage_path: string;
  // The name the file had on the uploader's computer.
  file_name: string;
  content_type: string;
  size_bytes: number;
  uploaded_by: string | null;
  created_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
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
  // The admin in charge of the branch.
  manager_id: string | null;
  email: string | null;
  // How many cars fit. null = not recorded.
  parking_spaces: number | null;
  // Customers can return cars outside opening hours (key drop box).
  after_hours_return: boolean;
  // Charged when a car is returned here from another branch.
  one_way_fee: number;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
}

// Opening hours for one weekday (1 = Monday ... 7 = Sunday).
// opens_at / closes_at look like "08:00:00"; both null = closed.
export interface BranchHours {
  branch_id: string;
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
}

// ----- Staff (workers at the branches who don't use the panel) -----

export type StaffJob =
  | "counter_agent"
  | "driver"
  | "valet"
  | "mechanic"
  | "cleaner"
  | "fleet_coordinator"
  | "branch_manager"
  | "security"
  | "other";

export type EmploymentType = "permanent_full_time" | "permanent_part_time" | "contract" | "casual";

export type StaffStatus = "active" | "on_leave" | "left";

export interface StaffMember {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  // null = not tied to one branch
  branch_id: string | null;
  job: StaffJob;
  // What they do day to day.
  duties: string | null;
  employment_type: EmploymentType;
  // The agency or company a contractor comes through.
  employer: string | null;
  status: StaffStatus;
  start_date: string;
  // Contract end, or their last day.
  end_date: string | null;
  licence_number: string | null;
  licence_expiry: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
}

export type CarTransferStatus = "planned" | "in_transit" | "arrived" | "cancelled";

// Moving a car from one branch to another.
export interface CarTransfer {
  id: string;
  car_id: string;
  from_branch_id: string | null;
  to_branch_id: string;
  status: CarTransferStatus;
  planned_for: string | null;
  departed_at: string | null;
  arrived_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// ----- Cars -----

export type CarStatus = "available" | "in_use" | "maintenance" | "inactive";
export type CarCategory = "economy" | "compact" | "midsize" | "suv" | "van" | "luxury";
export type CarTransmission = "automatic" | "manual";
export type CarFuelType = "petrol" | "diesel" | "hybrid" | "electric";

export type CarInsuranceCover = "comprehensive" | "third_party_fire_theft" | "third_party_property";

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
  // Insurance details (all optional).
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_cover: CarInsuranceCover | null;
  // What the business pays towards a claim, in dollars.
  insurance_excess: number | null;
  // State, province or region, e.g. "Punjab".
  registration_state: string | null;
  // When the next service is due, by date and/or odometer.
  next_service_due_date: string | null;
  next_service_due_km: number | null;
  // Worked out by the database: odometer within 1000 km (or miles) of the service.
  service_due_by_km: boolean;
  // Photo for the customer website (https only).
  image_url: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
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

export type MaintenanceKind = "service" | "repair" | "inspection" | "tyres" | "cleaning";
export type MaintenanceStatus = "scheduled" | "in_progress" | "completed" | "cancelled";

// Work done on a car, and what it cost.
export interface MaintenanceRecord {
  id: string;
  car_id: string;
  kind: MaintenanceKind;
  description: string;
  status: MaintenanceStatus;
  scheduled_for: string;
  completed_at: string | null;
  cost: number | null;
  odometer_km: number | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
}

// ----- Bookings and payments -----

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled"
  | "no_show";

// One rental: a customer, a car, and when and where they pick it up
// and bring it back. The database works out daily_rate, rental_days and
// total_amount, gives it its booking_number, and fills in the times.
export interface Booking {
  id: string;
  booking_number: string;
  user_id: string;
  car_id: string;
  pickup_branch_id: string;
  return_branch_id: string;
  pickup_at: string;
  return_at: string;
  status: BookingStatus;
  daily_rate: number;
  rental_days: number;
  discount_amount: number;
  total_amount: number;
  deposit_amount: number;
  odometer_out: number | null;
  odometer_in: number | null;
  notes: string | null;
  cancel_reason: string | null;
  picked_up_at: string | null;
  returned_at: string | null;
  cancelled_at: string | null;
  created_by: string | null;
  // The car's own price per day when the booking was priced, and the
  // pricing rules that changed it ("Summer +15%"). null = none.
  base_daily_rate: number | null;
  pricing_note: string | null;
  // The rental agreement the customer signed at handover.
  agreement_version: string | null;
  agreement_signed_name: string | null;
  agreement_signed_at: string | null;
  // "desk" = entered in this panel, "website" = the customer asked for
  // it on the website (it stays pending until an admin confirms it).
  source: BookingSource;
  created_at: string;
  updated_at: string;
}

export type BookingSource = "desk" | "website";

// handover = as the car leaves, return = as it comes back.
export type InspectionStage = "handover" | "return";
export type InspectionCleanliness = "clean" | "acceptable" | "dirty";

// What the car looked like at handover or return. Never changed.
export interface BookingInspection {
  id: string;
  booking_id: string;
  stage: InspectionStage;
  odometer_km: number;
  // Fuel (or battery) in percent.
  fuel_percent: number;
  cleanliness: InspectionCleanliness;
  exterior_ok: boolean;
  interior_ok: boolean;
  tyres_ok: boolean;
  lights_ok: boolean;
  damage_notes: string | null;
  inspected_by: string | null;
  created_at: string;
}

export type BookingChargeKind =
  | "late_return"
  | "fuel"
  | "extra_km"
  | "cleaning"
  | "damage"
  | "traffic_fine"
  | "toll"
  | "one_way"
  | "other";

// Extra money a booking owes on top of the rental price. Never
// deleted; a waived charge isn't owed any more.
export interface BookingCharge {
  id: string;
  booking_id: string;
  kind: BookingChargeKind;
  description: string;
  amount: number;
  // true = added by the database when the car came back.
  is_automatic: boolean;
  waived_at: string | null;
  waived_by: string | null;
  waive_reason: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type PricingRuleKind = "season" | "weekend" | "long_rental";

// Changes the price per day by a percentage (table pricing_rules).
export interface PricingRule {
  id: string;
  name: string;
  kind: PricingRuleKind;
  // +15 = 15% dearer, -10 = 10% cheaper.
  percent_change: number;
  // season only
  starts_on: string | null;
  ends_on: string | null;
  // long_rental only
  min_days: number | null;
  // null = every category / branch
  category: CarCategory | null;
  branch_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type FineOffenceType =
  | "speeding"
  | "red_light"
  | "parking"
  | "toll"
  | "mobile_phone"
  | "other";
export type FineStatus =
  | "received"
  | "nominated"
  | "charged"
  | "paid_by_business"
  | "disputed"
  | "cancelled";

// A traffic fine or toll for a car. The database finds the booking
// (and customer) that had the car at offence_at.
export interface TrafficFine {
  id: string;
  car_id: string;
  booking_id: string | null;
  user_id: string | null;
  offence_at: string;
  offence_type: FineOffenceType;
  issuer: string;
  notice_number: string;
  amount: number;
  due_date: string | null;
  status: FineStatus;
  charge_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type DistanceUnit = "km" | "mi";

// The one row of fees and rules (table rental_settings).
export interface RentalSettings {
  id: boolean;
  late_grace_minutes: number;
  refuel_fee_per_percent: number;
  cleaning_fee: number;
  // Free distance per rental day, in the distance unit; 0 = unlimited.
  daily_km_allowance: number;
  extra_km_fee: number;
  minimum_driver_age: number;
  fine_admin_fee: number;
  agreement_version: string;
  agreement_text: string;
  // Where the business is (see lib/region.ts).
  // ISO 3166, e.g. "GB".
  country_code: string;
  // ISO 4217, e.g. "GBP".
  currency_code: string;
  // IANA, e.g. "Europe/London".
  time_zone: string;
  distance_unit: DistanceUnit;
  // 1 = January ... 12 = December.
  financial_year_start_month: number;
  // The tax in % (prices include it), and the details a tax invoice shows.
  tax_name: string;
  tax_rate: number;
  business_name: string;
  // "ABN", "VAT number"... and the number itself. It is needed before
  // an invoice can be issued, unless the tax rate is 0.
  tax_number_label: string;
  business_tax_number: string | null;
  business_address: string | null;
  business_email: string | null;
  business_phone: string | null;
  // Named on the website's legal pages; left out when null.
  privacy_law_name: string | null;
  privacy_regulator_name: string | null;
  privacy_regulator_url: string | null;
  consumer_law_name: string | null;
  consumer_regulator_name: string | null;
  consumer_regulator_url: string | null;
  updated_by: string | null;
  updated_at: string;
}

export type PaymentKind = "rental" | "deposit" | "extra_charge" | "refund";
// "deposit" = paid from the deposit the customer already paid.
export type PaymentMethod = "card" | "cash" | "bank_transfer" | "deposit";
export type PaymentStatus = "pending" | "paid" | "failed";

// Money in (rental, deposit, extra charge) or out (refund) for a booking.
export interface Payment {
  id: string;
  booking_id: string;
  kind: PaymentKind;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  reference: string | null;
  note: string | null;
  paid_at: string | null;
  recorded_by: string | null;
  // Refunds only: the payment the money is given back for.
  refund_of: string | null;
  // RC-000001 (money in) or RF-000001 (refund), given when paid.
  receipt_number: string | null;
  created_at: string;
  updated_at: string;
}

// One line of a tax invoice. Amounts include the tax.
export interface InvoiceLine {
  description: string;
  amount: number;
}

// A tax invoice for a booking: a snapshot made when it was issued.
// Never changed or deleted: a wrong one is voided and a new one issued.
export interface Invoice {
  id: string;
  invoice_number: string;
  booking_id: string;
  status: "issued" | "void";
  issued_at: string;
  issued_by: string | null;
  business_name: string;
  tax_number_label: string;
  business_tax_number: string | null;
  business_address: string | null;
  customer_name: string;
  customer_email: string;
  lines: InvoiceLine[];
  total: number;
  // As they were when the invoice was issued.
  currency_code: string;
  tax_name: string;
  tax_rate: number;
  tax_amount: number;
  amount_paid: number;
  void_reason: string | null;
  voided_at: string | null;
  voided_by: string | null;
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
  // The booking a customer complained about on the website (null for
  // complaints entered here).
  booking_id: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
}

// One entry in a complaint's history (table: complaint_activity).
//   note               an admin wrote a note (body)
//   status             the status changed (old_value -> new_value)
//   assignment         the assignee changed (admin ids, null = nobody)
//   customer_notified  the customer was sent a message (body = title)
export type ComplaintActivityKind = "note" | "status" | "assignment" | "customer_notified";

export interface ComplaintActivity {
  id: string;
  complaint_id: string;
  actor_id: string | null;
  kind: ComplaintActivityKind;
  body: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

// An admin as the complaint pages see them (from complaint_staff()).
// can_resolve = can be picked in "Assigned to".
export interface ComplaintStaff {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  can_resolve: boolean;
}

// complaint_assigned:   a complaint was assigned to you
// expiry_reminder:      a car's registration, insurance or service is due
// website_booking:      a customer asked for or cancelled a booking on the website
// website_verification: a customer sent their licence to be checked
// website_complaint:    a customer raised a complaint on the website
// website_question:     a customer asked a question on the website
export type AdminNotificationKind =
  | "complaint_assigned"
  | "expiry_reminder"
  | "website_booking"
  | "website_verification"
  | "website_complaint"
  | "website_question";

// A message for one admin, shown in the bell (table: admin_notifications).
export interface AdminNotification {
  id: string;
  admin_id: string;
  kind: AdminNotificationKind;
  title: string;
  body: string;
  complaint_id: string | null;
  // The car or customer a reminder is about.
  car_id: string | null;
  user_id: string | null;
  // The staff member a reminder is about.
  staff_id: string | null;
  // The booking or customer question a website message is about.
  booking_id: string | null;
  query_id: string | null;
  actor_id: string | null;
  read_at: string | null;
  created_at: string;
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
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
}

export type NotificationAudience = "all_users" | "admins" | "single_user" | "app_versions";

// The phones the customer app runs on.
export type AppPlatform = "ios" | "android";
export type NotificationStatus = "draft" | "sent";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  audience: NotificationAudience;
  user_id: string | null;
  // Only for the "app_versions" audience, e.g. ["1.2.3"].
  app_versions: string[] | null;
  // Only for "app_versions": one platform, or null for both.
  app_platform: AppPlatform | null;
  // The booking an automatic message is about; null for all others.
  booking_id: string | null;
  status: NotificationStatus;
  created_by: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
  // Set when "Delete" moved it to the Archive (see archiveService.ts).
  deleted_at: string | null;
  deleted_by: string | null;
}

// One installed copy of the customer app (reported by the app itself).
export interface UserDevice {
  id: string;
  user_id: string;
  device_key: string;
  platform: AppPlatform;
  app_version: string;
  push_token: string | null;
  last_seen_at: string;
  created_at: string;
}

// One row of the app_versions_in_use view.
export interface AppVersionInUse {
  app_version: string;
  platform: AppPlatform;
  device_count: number;
  user_count: number;
  last_seen_at: string;
}

// "archive" = moved to the Archive by Delete; "restore" = brought back.
export type AuditAction = "insert" | "update" | "delete" | "archive" | "restore";

export interface AuditLog {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  action: AuditAction;
  table_name: string;
  record_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  // Why the admin made the change (asked for on every update and delete).
  reason: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------
// The customer website (see supabase/README.md, "The customer website")
// ---------------------------------------------------------------------

// One customer who uses the website (table: website_accounts).
export interface WebsiteAccount {
  user_id: string;
  signed_up_at: string;
  // Updated at most every 5 minutes while they use the website.
  last_seen_at: string;
  inbox_read_at: string | null;
  // "email" (email + password), "google" or "other".
  sign_in_method: string;
}

// What a customer did on the website (table: customer_activity).
export type CustomerActivityKind =
  | "signed_up"
  | "linked_account"
  | "profile_updated"
  | "verification_submitted"
  | "document_uploaded"
  | "booking_requested"
  | "booking_cancelled"
  | "complaint_raised"
  | "question_asked";

export interface CustomerActivity {
  id: number;
  user_id: string;
  kind: CustomerActivityKind;
  // One line, e.g. "Asked to book Toyota Corolla, 3 Jan 10:00 to 5 Jan 10:00 (BK-000123)".
  summary: string;
  booking_id: string | null;
  created_at: string;
}
