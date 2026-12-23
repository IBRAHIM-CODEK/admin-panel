-- =====================================================================
-- Only the super admin manages admins and access control
--
-- Before: approving, editing and removing admins needed the
-- 'admins.write' permission, and changing roles needed 'roles.manage'.
-- Those are normal permissions, so a super admin could tick them for
-- another role and that role could then manage admins too.
--
-- Now: these actions check the person's ROLE instead. Only an active
-- admin whose role is the built-in 'super_admin' role can:
--   - approve, edit (change role or status) and remove other admins
--   - create, rename and delete roles
--   - change which permissions a role has
--
-- The two old permissions are removed, so nobody can hand them out.
-- Viewing the admin list still uses 'admins.read'.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper: is the signed-in person an active super admin?
-- Same pattern as private.is_active_admin(): SECURITY DEFINER so it can
-- read admins and roles past their own RLS, empty search_path, and it
-- only looks at the caller's own row.
-- ---------------------------------------------------------------------
create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins as a
    join public.roles as r on r.id = a.role_id
    where a.id = (select auth.uid())
      and a.status = 'active'
      and r.name = 'super_admin'
      and r.is_system = true
  );
$$;

revoke all on function private.is_super_admin() from public;
grant execute on function private.is_super_admin() to authenticated;

-- ---------------------------------------------------------------------
-- roles: only the super admin can create, edit or delete them.
-- System roles (super_admin itself) still can't be changed.
-- ---------------------------------------------------------------------
drop policy "Role managers can create roles" on public.roles;
drop policy "Role managers can edit non-system roles" on public.roles;
drop policy "Role managers can delete non-system roles" on public.roles;

create policy "Super admins can create roles"
on public.roles for insert
to authenticated
with check ((select private.is_super_admin()) and is_system = false);

create policy "Super admins can edit non-system roles"
on public.roles for update
to authenticated
using ((select private.is_super_admin()) and is_system = false)
with check ((select private.is_super_admin()) and is_system = false);

create policy "Super admins can delete non-system roles"
on public.roles for delete
to authenticated
using ((select private.is_super_admin()) and is_system = false);

-- ---------------------------------------------------------------------
-- role_permissions: only the super admin can change what a role can do.
-- ---------------------------------------------------------------------
drop policy "Role managers can add permissions to non-system roles" on public.role_permissions;
drop policy "Role managers can remove permissions from non-system roles" on public.role_permissions;

create policy "Super admins can add permissions to non-system roles"
on public.role_permissions for insert
to authenticated
with check (
  (select private.is_super_admin())
  and not exists (
    select 1 from public.roles as r
    where r.id = role_permissions.role_id and r.is_system = true
  )
);

create policy "Super admins can remove permissions from non-system roles"
on public.role_permissions for delete
to authenticated
using (
  (select private.is_super_admin())
  and not exists (
    select 1 from public.roles as r
    where r.id = role_permissions.role_id and r.is_system = true
  )
);

-- ---------------------------------------------------------------------
-- admins: only the super admin can approve, edit or remove OTHER
-- admins. Nobody can change their own row, so a super admin can't
-- lock themselves out, and there is always at least one super admin.
-- ---------------------------------------------------------------------
drop policy "Admin managers can edit other admins" on public.admins;
drop policy "Admin managers can remove other admins" on public.admins;

create policy "Super admins can edit other admins"
on public.admins for update
to authenticated
using ((select private.is_super_admin()) and id <> (select auth.uid()))
with check ((select private.is_super_admin()) and id <> (select auth.uid()));

create policy "Super admins can remove other admins"
on public.admins for delete
to authenticated
using ((select private.is_super_admin()) and id <> (select auth.uid()));

-- ---------------------------------------------------------------------
-- Remove the two permissions the super admin check replaces.
-- role_permissions rows that use them are removed with them
-- (on delete cascade).
-- ---------------------------------------------------------------------
delete from public.permissions where key in ('admins.write', 'roles.manage');
