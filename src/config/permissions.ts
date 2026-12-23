// =====================================================================
// THE list of permissions. This file is the one place to add, change
// or remove a permission.
//
// To add a permission:
//   1. Add an entry to PERMISSIONS below, for example:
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
// Removing a permission: delete its entry and run step 2. Roles lose
// it, and any policy that still checks it will refuse everyone.
//
// The super admin always gets every permission; you never list it.
// After a permission exists, the super admin can give it to or take it
// from any role on the Access control page.
// =====================================================================

// Built-in roles that a NEW permission can be given to straight away.
// This is only used the first time the permission is added; after that
// the Access control page decides.
export type DefaultRole = "admin" | "support" | "viewer";

export interface PermissionDefinition {
  // "area.action" in lowercase, for example "cars.write".
  key: string;
  // Heading it appears under on the Access control page.
  group: string;
  // Shown next to its checkbox on the Access control page.
  description: string;
  // Built-in roles that get it when it is first added.
  defaultRoles: readonly DefaultRole[];
}

export const PERMISSIONS = [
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

  // ---- Drivers ----
  {
    key: "drivers.read",
    group: "Drivers",
    description: "View drivers",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "drivers.write",
    group: "Drivers",
    description: "Create, edit and delete drivers",
    defaultRoles: ["admin"],
  },

  // ---- Operations ----
  {
    key: "locations.read",
    group: "Operations",
    description: "View car and driver locations",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "complaints.read",
    group: "Operations",
    description: "View car and driver complaints",
    defaultRoles: ["admin", "support", "viewer"],
  },
  {
    key: "complaints.write",
    group: "Operations",
    description: "Create, update and resolve complaints",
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

  // ---- Admins ----
  // Managing admins and roles is not a permission: only the super admin
  // can do it (see private.is_super_admin() in the migrations).
  {
    key: "admins.read",
    group: "Admins",
    description: "View admin accounts",
    defaultRoles: ["admin"],
  },
  {
    key: "logs.read",
    group: "Admins",
    description: "View the audit log",
    defaultRoles: ["admin"],
  },
] as const satisfies readonly PermissionDefinition[];

// Every permission key above, as a type: "users.read" | "users.write" | ...
// useHasPermission() and the sidebar use it, so a misspelt key is a
// type error instead of a button that silently never shows.
export type PermissionKey = (typeof PERMISSIONS)[number]["key"];
