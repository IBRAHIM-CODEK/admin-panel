// ---------------------------------------------------------------------
// Text helpers for showing an admin.
// ---------------------------------------------------------------------

// The admin's name, or their email when they have no name yet.
export function getAdminDisplayName(admin: { full_name: string; email: string }): string {
  if (admin.full_name !== "") {
    return admin.full_name;
  }
  return admin.email;
}
