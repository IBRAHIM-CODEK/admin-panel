// ---------------------------------------------------------------------
// Checks that run in a route's beforeLoad, before its page opens.
// Each one either returns normally (go ahead) or throws a redirect.
//
// Every page uses one of these, so you can see at the top of a route
// file who may open it:
//   beforeLoad: () => requirePermission("users.read"),
//
// They only decide which pages show. The database checks every read
// and write again with Row Level Security.
// ---------------------------------------------------------------------
import { redirect } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import type { PermissionKey } from "@/config/permissions";
import { supabase } from "@/lib/supabaseClient";
import { store } from "@/store/store";
import { setSession } from "@/store/slices/authSlice";

// The signed-in session, saved in Redux. No session -> Login page.
export async function requireSession(): Promise<Session> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (session === null) {
    throw redirect({ to: "/Login" });
  }
  store.dispatch(setSession(session));
  return session;
}

// The signed-in admin's role must have this permission. If not -> Home.
// (The _main layout has already loaded the admin's permissions.)
export function requirePermission(permissionKey: PermissionKey) {
  const permissions = store.getState().auth.permissions;
  if (!permissions.includes(permissionKey)) {
    throw redirect({ to: "/Home" });
  }
}

// Only the super admin may open this page. Everyone else -> Home.
export function requireSuperAdmin() {
  const roleName = store.getState().auth.roleName;
  if (roleName !== "super_admin") {
    throw redirect({ to: "/Home" });
  }
}
