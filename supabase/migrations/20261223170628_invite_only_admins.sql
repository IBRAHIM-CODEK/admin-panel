-- =====================================================================
-- Invite-only admins
--
-- Before: anyone could sign up (or use Google) and then add their own
-- 'pending' row to admins, asking for access.
--
-- Now: only the super admin adds admins. They fill in the new admin's
-- name, email, password and role on the All admins page. The
-- create-admin Edge Function (supabase/functions/create-admin) makes
-- the login account, then adds the admin row AS the super admin, so
-- the policy below still checks who is doing it and the audit log
-- records the super admin.
--
-- Sign-ups are also turned off in Supabase Auth (enable_signup = false
-- in supabase/config.jsonc, "Allow new users to sign up" in the
-- dashboard), so Google login only works for emails that were added.
-- =====================================================================

-- ---------------------------------------------------------------------
-- admins: people can no longer add their own row; the super admin adds
-- rows for other people.
-- ---------------------------------------------------------------------
drop policy "Signed-in users can request admin access for themselves" on public.admins;

create policy "Super admins can add other admins"
on public.admins for insert
to authenticated
with check ((select private.is_super_admin()) and id <> (select auth.uid()));

-- ---------------------------------------------------------------------
-- Helper for the create-admin function: the login id for an email.
-- Used when that email already has a login (for example an admin who
-- was removed and is now added again), so the function can reuse it.
--
-- Only the service role (the Edge Function) may call it. Browsers never
-- can: it is revoked from anon and authenticated.
-- ---------------------------------------------------------------------
create or replace function public.auth_user_id_by_email(user_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users as u
  where lower(u.email) = lower(user_email)
  limit 1;
$$;

revoke all on function public.auth_user_id_by_email(text) from public;
revoke all on function public.auth_user_id_by_email(text) from anon, authenticated;
grant execute on function public.auth_user_id_by_email(text) to service_role;
