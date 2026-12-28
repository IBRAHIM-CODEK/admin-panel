// =====================================================================
// THE list of permissions. This file is the one place to add, change
// or remove a permission.
//
// To add a permission:
//   1. Add its key to the PermissionKey list below, for example:
//        | "reports.read"
//      and add an entry for it to PERMISSIONS, for example:
//        {
//          key: "reports.read",
//          group: "Reports",
//          description: "View reports",
//          defaultRoles: ["admin"],
//        },
//   2. Run:  pnpm permissions:sync
//      This writes a new migration in supabase/migrations that puts the
//      permission in the database. Commit it with your change.
//   3. Use it:
//        - in a page or button:   useHasPermission("reports.read")
//        - in a sidebar link:     permission: "reports.read"
//        - in an RLS policy:      private.has_permission('reports.read')
//   4. Apply the migration (see supabase/README.md).
//
// Changing a group or description: edit it here and run step 2.
// Removing a permission: delete its key from PermissionKey and its entry
// from PERMISSIONS, then run step 2. Roles lose it, and any policy that
// still checks it will refuse everyone.
//
// The super admin always gets every permission; you never list it.
// After a permission exists, the super admin can give it to or take it
// from any role on the Roles page.
// =====================================================================

// Built-in roles that a NEW permission can be given to straight away.
// This is only used the first time the permission is added; after that
// the Roles page decides.
export type DefaultRole = "admin" | "support" | "viewer";

// Every permission key, written out by hand. useHasPermission(), the
// route guards and the sidebar use this type, so a misspelt key is a
// type error instead of a button that silently never shows.
// Keys are "area.action" in lowercase, for example "cars.write".
export type PermissionKey =
  | "users.read"
  | "users.write"
  | "verification.read"
  | "verification.review"
  | "cars.read"
  | "cars.write"
  | "maintenance.read"
  | "maintenance.write"
  | "branches.read"
  | "branches.write"
  | "staff.read"
  | "staff.write"
  | "reports.read"
  | "bookings.read"
  | "bookings.write"
  | "pricing.manage"
  | "fines.read"
  | "fines.write"
  | "payments.read"
  | "payments.write"
  | "locations.read"
  | "complaints.read"
  | "complaints.write"
  | "complaints.assign"
  | "complaints.resolve"
  | "queries.read"
  | "queries.write"
  | "notifications.read"
  | "notifications.write"
  | "admins.read"
  | "roles.manage"
  | "logs.read"
  | "archive.manage";

export interface PermissionDefinition {
  key: PermissionKey;
  // Heading it appears under on the Roles page.
  group: string;
  // Shown next to its checkbox on the Roles page.
  description: string;
  // Built-in roles that get it when it is first added.
  defaultRoles: DefaultRole[];
}

export const PERMISSIONS: PermissionDefinition[] = [
  // ---- Users ----
  {
    key: "users.read",
    group: "Users",
    description: "View users",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "users.write",
    group: "Users",
    description: "Create, edit and delete users",
    defaultRoles: ["admin"],
  },
  {
    key: "verification.read",
    group: "Users",
    description: "View identity verification requests",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "verification.review",
    group: "Users",
    description: "Approve or reject verification requests",
    defaultRoles: ["admin", "support"],
  },

  // ---- Cars ----
  {
    key: "cars.read",
    group: "Cars",
    description: "View cars",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "cars.write",
    group: "Cars",
    description: "Create, edit and delete cars",
    defaultRoles: ["admin"],
  },

  // ---- Maintenance ----
  {
    key: "maintenance.read",
    group: "Maintenance",
    description: "View services, repairs and inspections",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "maintenance.write",
    group: "Maintenance",
    description: "Plan and record services, repairs and inspections",
    defaultRoles: ["admin", "support"],
  },

  // ---- Bookings ----
  {
    key: "bookings.read",
    group: "Bookings",
    description: "View bookings",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "bookings.write",
    group: "Bookings",
    description: "Create bookings, hand over and take back cars, cancel bookings",
    defaultRoles: ["admin", "support"],
  },
  {
    key: "pricing.manage",
    group: "Bookings",
    description:
      "Change pricing rules, rental fees, the rental agreement, and the business's country, currency, tax and details",
    defaultRoles: ["admin"],
  },
  {
    key: "fines.read",
    group: "Bookings",
    description: "View traffic fines and tolls",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "fines.write",
    group: "Bookings",
    description: "Enter traffic fines, charge them to customers, and update them",
    defaultRoles: ["admin", "support"],
  },

  // ---- Payments ----
  {
    key: "payments.read",
    group: "Payments",
    description: "View payments and refunds",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "payments.write",
    group: "Payments",
    description: "Record payments and refunds, and waive extra charges",
    defaultRoles: ["admin", "support"],
  },

  // ---- Branches ----
  {
    key: "branches.read",
    group: "Branches",
    description: "View pickup and return branches",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "branches.write",
    group: "Branches",
    description: "Create, edit and close branches",
    defaultRoles: ["admin"],
  },

  // ---- Operations ----
  {
    key: "locations.read",
    group: "Operations",
    description: "View car locations",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "complaints.read",
    group: "Operations",
    description: "View car complaints",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "complaints.write",
    group: "Operations",
    description: "Raise complaints, edit their details and delete them",
    defaultRoles: ["admin", "support"],
  },
  {
    key: "complaints.assign",
    group: "Operations",
    description: "Choose who handles a complaint",
    defaultRoles: ["admin", "support"],
  },
  {
    // Admins with this can be picked in "Assigned to", and can work on
    // the complaints assigned to them (see the complaint handling
    // migration for the exact rules).
    key: "complaints.resolve",
    group: "Operations",
    description:
      "Work on complaints assigned to them: change the status, add notes, contact the customer",
    defaultRoles: ["admin", "support"],
  },
  {
    key: "queries.read",
    group: "Operations",
    description: "View car queries",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "queries.write",
    group: "Operations",
    description: "Answer and close car queries",
    defaultRoles: ["admin", "support"],
  },

  // ---- Notifications ----
  {
    key: "notifications.read",
    group: "Notifications",
    description: "View notifications",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "notifications.write",
    group: "Notifications",
    description: "Create and send notifications",
    defaultRoles: ["admin"],
  },

  // ---- Staff ----
  // Workers at the branches who don't use the panel (drivers,
  // mechanics, cleaners...).
  {
    key: "staff.read",
    group: "Staff",
    description: "View staff, their jobs, branches and contact details",
    defaultRoles: ["admin", "support"],
  },
  {
    key: "staff.write",
    group: "Staff",
    description: "Add, edit and archive staff (and get their contract and licence reminders)",
    defaultRoles: ["admin"],
  },

  // ---- Reports ----
  {
    key: "reports.read",
    group: "Reports",
    description:
      "View and export reports and analytics: money in and out, tax, bookings, fleet use and growth",
    defaultRoles: ["admin"],
  },

  // ---- Admins ----
  // Adding, editing and removing admins is not a permission: only the
  // super admin can do it (see private.is_super_admin() in the migrations).
  {
    key: "admins.read",
    group: "Admins",
    description: "View admin accounts",
    defaultRoles: ["admin"],
  },
  // Role managers can create roles and change their permissions, but
  // only with permissions their own role has, and never their own role.
  // No built-in role gets it; the super admin gives it out.
  {
    key: "roles.manage",
    group: "Admins",
    description: "Create roles and choose their permissions",
    defaultRoles: [],
  },
  {
    key: "logs.read",
    group: "Admins",
    description: "View the audit log",
    defaultRoles: ["admin"],
  },
  {
    // "Delete" never removes anything: it moves the record to the Archive.
    key: "archive.manage",
    group: "Admins",
    description: "See deleted (archived) records and restore them",
    defaultRoles: [],
  },
];
