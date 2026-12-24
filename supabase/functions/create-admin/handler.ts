// =====================================================================
// create-admin: lets the super admin add a new admin.
//
// The browser sends: { full_name, email, password, role_id }
// with the super admin's login token. This function:
//   1. checks the caller is the active super admin
//   2. checks the form values
//   3. creates the login (email + password) with the service-role key
//      (or reuses the login if that email already has one, but never a
//      customer's login from the Flux app)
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
import type { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

type CreateClientFunction = typeof createClient;

export interface HandlerSettings {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  // Passed in so this file has no Deno-only imports.
  createClient: CreateClientFunction;
}

// What the caller's own admins row looks like when read with its role.
interface CallerAdminRow {
  status: string;
  role: { name: string } | null;
}

interface NewAdminForm {
  fullName: string;
  email: string;
  password: string;
  roleId: string;
}

interface Login {
  id: string;
  // true when this request made the login, false when it reused one.
  isNew: boolean;
}

// Thrown by the steps below to stop and send an error answer.
class ReplyError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// The browser app calls this from another origin, so allow that.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
const MIN_NAME_LENGTH = 2;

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

// ---- 1. Who is calling? ----

function readAuthHeader(request: Request): string {
  const authHeader = request.headers.get("Authorization");
  if (authHeader === null || !authHeader.startsWith("Bearer ")) {
    throw new ReplyError(401, "You are not signed in.");
  }
  return authHeader;
}

async function checkCallerIsSuperAdmin(callerClient: SupabaseClient, token: string): Promise<void> {
  const { data: userData, error: userError } = await callerClient.auth.getUser(token);
  if (userError !== null || userData.user === null) {
    throw new ReplyError(401, "Your session has expired. Please sign in again.");
  }
  const callerId = userData.user.id;

  const { data, error: callerError } = await callerClient
    .from("admins")
    .select("status, role:roles(name)")
    .eq("id", callerId)
    .maybeSingle();
  if (callerError !== null) {
    // The database's own message stays in the server log: it can name
    // tables and constraints, and anyone signed in can reach this line.
    console.error("create-admin: reading the caller failed", callerError);
    throw new ReplyError(500, "Could not check your account. Please try again.");
  }
  const callerAdmin = data as CallerAdminRow | null;

  let callerRoleName = "";
  if (callerAdmin !== null && callerAdmin.role !== null) {
    callerRoleName = callerAdmin.role.name;
  }
  if (callerAdmin === null || callerAdmin.status !== "active" || callerRoleName !== "super_admin") {
    throw new ReplyError(403, "Only the super admin can add admins.");
  }
}

// ---- 2. Check the form values ----

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    return await request.json();
  } catch {
    throw new ReplyError(400, "The request body must be JSON.");
  }
}

function readNewAdminForm(body: Record<string, unknown>): NewAdminForm {
  const fullName = readText(body, "full_name");
  const email = readText(body, "email").toLowerCase();
  const roleId = readText(body, "role_id");
  // Passwords are not trimmed: spaces are allowed in them.
  let password = "";
  if (typeof body.password === "string") {
    password = body.password;
  }

  if (fullName.length < MIN_NAME_LENGTH) {
    throw new ReplyError(400, "Enter the admin's name.");
  }
  if (!EMAIL_FORMAT.test(email)) {
    throw new ReplyError(400, "Enter a valid email address.");
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new ReplyError(400, `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  return { fullName: fullName, email: email, password: password, roleId: roleId };
}

async function checkRoleExists(callerClient: SupabaseClient, roleId: string): Promise<void> {
  const { data: role } = await callerClient
    .from("roles")
    .select("id")
    .eq("id", roleId)
    .maybeSingle();
  if (role === null) {
    throw new ReplyError(400, "Pick a role.");
  }
}

// ---- 3. Create (or reuse) the login ----

async function createOrReuseLogin(
  serviceClient: SupabaseClient,
  form: NewAdminForm,
): Promise<Login> {
  const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
    email: form.email,
    password: form.password,
    email_confirm: true,
    user_metadata: { full_name: form.fullName },
  });

  if (createError === null && created.user !== null) {
    return { id: created.user.id, isNew: true };
  }

  if (createError !== null && createError.code === "email_exists") {
    const existingId = await reuseExistingLogin(serviceClient, form);
    return { id: existingId, isNew: false };
  }

  let message = "Could not create the login.";
  if (createError !== null) {
    message = createError.message;
  }
  throw new ReplyError(400, message);
}

// The email already has a login. Reuse it with the new password, unless
// it is already an admin, or it is a customer's login: customers of the
// Flux app sign in with the same Supabase logins, and reusing one would
// change the customer's password and make their login (and any session
// they have open) an admin login. If a lookup fails we stop, rather than
// risk changing the password of a login we couldn't check.
async function reuseExistingLogin(
  serviceClient: SupabaseClient,
  form: NewAdminForm,
): Promise<string> {
  const { data: existingId, error: lookupError } = await serviceClient.rpc(
    "auth_user_id_by_email",
    { user_email: form.email },
  );
  if (lookupError !== null || typeof existingId !== "string") {
    throw new ReplyError(500, "Could not find the existing login for this email.");
  }

  const { data: existingAdmin, error: adminLookupError } = await serviceClient
    .from("admins")
    .select("id")
    .eq("id", existingId)
    .maybeSingle();
  if (adminLookupError !== null) {
    console.error("create-admin: checking for an admin failed", adminLookupError);
    throw new ReplyError(500, "Could not check the existing login for this email.");
  }
  if (existingAdmin !== null) {
    throw new ReplyError(409, "This email is already an admin.");
  }

  const { data: customer, error: customerLookupError } = await serviceClient
    .from("users")
    .select("id")
    .eq("auth_user_id", existingId)
    .limit(1)
    .maybeSingle();
  if (customerLookupError !== null) {
    console.error("create-admin: checking for a customer failed", customerLookupError);
    throw new ReplyError(500, "Could not check the existing login for this email.");
  }
  if (customer !== null) {
    throw new ReplyError(
      409,
      "This email is a customer's login for the Flux app. Use a different email for the admin.",
    );
  }

  const { error: updateError } = await serviceClient.auth.admin.updateUserById(existingId, {
    password: form.password,
    email_confirm: true,
    user_metadata: { full_name: form.fullName },
  });
  if (updateError !== null) {
    throw new ReplyError(400, updateError.message);
  }
  return existingId;
}

// ---- 4. Add the admin row as the caller ----

async function addAdminRow(
  callerClient: SupabaseClient,
  serviceClient: SupabaseClient,
  form: NewAdminForm,
  login: Login,
): Promise<void> {
  const { error: insertError } = await callerClient.from("admins").insert({
    id: login.id,
    email: form.email,
    full_name: form.fullName,
    role_id: form.roleId,
    status: "active",
  });

  if (insertError !== null) {
    // Undo step 3 so no half-made login is left behind.
    if (login.isNew) {
      await serviceClient.auth.admin.deleteUser(login.id);
    }
    throw new ReplyError(400, insertError.message);
  }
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

  try {
    const authHeader = readAuthHeader(request);
    const token = authHeader.slice("Bearer ".length);

    // This client acts as the caller, so Row Level Security applies.
    const callerClient = settings.createClient(settings.supabaseUrl, settings.anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await checkCallerIsSuperAdmin(callerClient, token);

    const body = await readJsonBody(request);
    const form = readNewAdminForm(body);
    await checkRoleExists(callerClient, form.roleId);

    // This client uses the service-role key and skips Row Level Security.
    const serviceClient = settings.createClient(settings.supabaseUrl, settings.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = await createOrReuseLogin(serviceClient, form);

    await addAdminRow(callerClient, serviceClient, form, login);
    return reply(200, { id: login.id });
  } catch (error) {
    if (error instanceof ReplyError) {
      return reply(error.status, { error: error.message });
    }
    throw error;
  }
}
