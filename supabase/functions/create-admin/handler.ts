// =====================================================================
// create-admin: lets the super admin add a new admin.
//
// The browser sends: { full_name, email, password, role_id }
// with the super admin's login token. This function:
//   1. checks the caller is the active super admin
//   2. checks the form values
//   3. creates the login (email + password) with the service-role key
//      (or reuses the login if that email already has one)
//   4. adds the admins row AS THE CALLER, so Row Level Security checks
//      it again and the audit log records the super admin
// If step 4 fails, a login made in step 3 is deleted again.
//
// The service-role key only exists here, on the server. Never put it in
// the browser app.
//
// The logic lives in this file (plain TypeScript, no Deno-only code) so
// it can also be tested with Node. index.ts is the Deno entry point.
// =====================================================================
import type { createClient } from "npm:@supabase/supabase-js@2";

export interface HandlerSettings {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  // Passed in so this file has no Deno-only imports.
  createClient: typeof createClient;
}

// The browser app calls this from another origin, so allow that.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

// Send a JSON answer.
function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status: status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Read a text field from the request body ("" when missing).
function readText(body: Record<string, unknown>, name: string): string {
  const value = body[name];
  if (typeof value === "string") {
    return value.trim();
  }
  return "";
}

export async function handleCreateAdmin(
  request: Request,
  settings: HandlerSettings,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (request.method !== "POST") {
    return reply(405, { error: "Use POST." });
  }

  // ---- 1. Who is calling? ----
  const authHeader = request.headers.get("Authorization");
  if (authHeader === null || !authHeader.startsWith("Bearer ")) {
    return reply(401, { error: "You are not signed in." });
  }
  const token = authHeader.slice("Bearer ".length);

  // This client acts as the caller, so Row Level Security applies.
  const callerClient = settings.createClient(settings.supabaseUrl, settings.anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await callerClient.auth.getUser(token);
  if (userError !== null || userData.user === null) {
    return reply(401, { error: "Your session has expired. Please sign in again." });
  }
  const callerId = userData.user.id;

  const { data: callerAdmin, error: callerError } = await callerClient
    .from("admins")
    .select("status, role:roles(name)")
    .eq("id", callerId)
    .maybeSingle();
  if (callerError !== null) {
    return reply(500, { error: callerError.message });
  }

  let callerRoleName = "";
  if (callerAdmin !== null && callerAdmin.role !== null) {
    callerRoleName = (callerAdmin.role as { name: string }).name;
  }
  if (callerAdmin === null || callerAdmin.status !== "active" || callerRoleName !== "super_admin") {
    return reply(403, { error: "Only the super admin can add admins." });
  }

  // ---- 2. Check the form values ----
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "The request body must be JSON." });
  }

  const fullName = readText(body, "full_name");
  const email = readText(body, "email").toLowerCase();
  const roleId = readText(body, "role_id");
  // Passwords are not trimmed: spaces are allowed in them.
  let password = "";
  if (typeof body.password === "string") {
    password = body.password;
  }

  if (fullName.length < 2) {
    return reply(400, { error: "Enter the admin's name." });
  }
  if (!EMAIL_FORMAT.test(email)) {
    return reply(400, { error: "Enter a valid email address." });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return reply(400, {
      error: `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    });
  }

  const { data: role } = await callerClient
    .from("roles")
    .select("id")
    .eq("id", roleId)
    .maybeSingle();
  if (role === null) {
    return reply(400, { error: "Pick a role." });
  }

  // ---- 3. Create (or reuse) the login ----
  // This client uses the service-role key and skips Row Level Security.
  const serviceClient = settings.createClient(settings.supabaseUrl, settings.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let newAdminId = "";
  let createdLogin = false;

  const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
    email: email,
    password: password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createError === null && created.user !== null) {
    newAdminId = created.user.id;
    createdLogin = true;
  } else if (createError !== null && createError.code === "email_exists") {
    // The email already has a login, for example an admin who was
    // removed earlier. Reuse it, unless it is already an admin.
    const { data: existingId, error: lookupError } = await serviceClient.rpc(
      "auth_user_id_by_email",
      { user_email: email },
    );
    if (lookupError !== null || typeof existingId !== "string") {
      return reply(500, { error: "Could not find the existing login for this email." });
    }

    const { data: existingAdmin } = await serviceClient
      .from("admins")
      .select("id")
      .eq("id", existingId)
      .maybeSingle();
    if (existingAdmin !== null) {
      return reply(409, { error: "This email is already an admin." });
    }

    const { error: updateError } = await serviceClient.auth.admin.updateUserById(existingId, {
      password: password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (updateError !== null) {
      return reply(400, { error: updateError.message });
    }
    newAdminId = existingId;
  } else {
    let message = "Could not create the login.";
    if (createError !== null) {
      message = createError.message;
    }
    return reply(400, { error: message });
  }

  // ---- 4. Add the admin row as the caller ----
  const { error: insertError } = await callerClient.from("admins").insert({
    id: newAdminId,
    email: email,
    full_name: fullName,
    role_id: roleId,
    status: "active",
  });

  if (insertError !== null) {
    // Undo step 3 so no half-made login is left behind.
    if (createdLogin) {
      await serviceClient.auth.admin.deleteUser(newAdminId);
    }
    return reply(400, { error: insertError.message });
  }

  return reply(200, { id: newAdminId });
}
