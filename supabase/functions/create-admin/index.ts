// Deno entry point for the create-admin Edge Function.
// All the logic is in handler.ts.
//
// Supabase gives every Edge Function these settings automatically:
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.
//
// Deploy with:  pnpm dlx supabase functions deploy create-admin
import { createClient } from "npm:@supabase/supabase-js@2";
import { handleCreateAdmin } from "./handler.ts";

Deno.serve((request) =>
  handleCreateAdmin(request, {
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    anonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    createClient: createClient,
  }),
);
