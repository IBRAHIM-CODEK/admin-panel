-- =====================================================================
-- Role managers and temporary access
--
-- 1. Role managers
--    Before: only the super admin could create roles and change what
--    they allow (see 20261223000600_super_admin_only.sql).
--    Now: the super admin can also let other admins do it, by giving
--    their role the 'roles.manage' permission. To stop a role manager
--    from giving themselves more power:
--      - they can only tick or untick permissions their OWN role has
--      - they can't change their own role
--      - they can only delete roles nobody has
--      - only the super admin assigns roles to admins (unchanged)
--
-- 2. Temporary access
--    The super admin can give an admin one or more extra permissions
--    for a while (at most 30 days), with a reason. The access ends by
--    itself, or earlier when the super admin takes it back. Rows are
--    never deleted, so the history stays.
--
-- private.has_permission() now counts active temporary access too, so
-- every existing Row Level Security policy respects it automatically.
-- =====================================================================

-- ---------------------------------------------------------------------
-- temporary_access: one row per admin + permission + time window.
-- ---------------------------------------------------------------------
create table public.temporary_access (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admins (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  reason text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  granted_by uuid references public.admins (id) on delete set null,
  -- Set when the super admin takes the access back early.
  revoked_at timestamptz,
  revoked_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint temporary_access_reason_length check (char_length(reason) between 3 and 300),
  constraint temporary_access_ends_after_start check (ends_at > starts_at),
  constraint temporary_access_max_30_days check (ends_at <= starts_at + interval '30 days')
);

-- "What does this admin have right now?" is the common question.
create index temporary_access_admin_id_ends_at_idx on public.temporary_access (admin_id, ends_at);
create index temporary_access_permission_id_idx on public.temporary_access (permission_id);
create index temporary_access_granted_by_idx on public.temporary_access (granted_by);
create index temporary_access_revoked_by_idx on public.temporary_access (revoked_by);

create trigger temporary_access_set_updated_at
before update on public.temporary_access
for each row execute function private.set_updated_at();

-- Fill in who and when, so the app can't fake them:
--   new row:        starts now, granted by the signed-in admin
--   taking it back: revoked now, by the signed-in admin, and only once
create or replace function private.stamp_temporary_access()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.starts_at := now();
    new.granted_by := (select auth.uid());
    new.revoked_at := null;
    new.revoked_by := null;
    return new;
  end if;

  if old.revoked_at is not null then
    raise exception 'This access was already taken back.';
  end if;
  if new.revoked_at is null then
    raise exception 'Temporary access can only be taken back, not changed.';
  end if;

  new.revoked_at := now();
  new.revoked_by := (select auth.uid());
  return new;
end;
$$;

revoke all on function private.stamp_temporary_access() from public;

create trigger temporary_access_stamp
before insert or update on public.temporary_access
for each row execute function private.stamp_temporary_access();

create trigger temporary_access_audit
after insert or update or delete on public.temporary_access
for each row execute function private.log_row_change();

-- ---------------------------------------------------------------------
-- has_permission: the role's permissions PLUS active temporary access.
-- ---------------------------------------------------------------------
create or replace function private.has_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    -- From the admin's role
    exists (
      select 1
      from public.admins as a
      join public.role_permissions as rp on rp.role_id = a.role_id
      join public.permissions as p on p.id = rp.permission_id
      where a.id = (select auth.uid())
        and a.status = 'active'
        and p.key = permission_key
    )
    -- Or from temporary access that is running right now
    or exists (
      select 1
      from public.admins as a
      join public.temporary_access as t on t.admin_id = a.id
      join public.permissions as p on p.id = t.permission_id
      where a.id = (select auth.uid())
        and a.status = 'active'
        and p.key = permission_key
        and t.revoked_at is null
        and t.starts_at <= now()
        and t.ends_at > now()
    );
$$;

-- ---------------------------------------------------------------------
-- Helpers for the role rules. SECURITY DEFINER so they can read admins
-- and role_permissions past RLS; each only answers yes/no.
-- ---------------------------------------------------------------------

-- The signed-in admin's role id.
create or replace function private.my_role_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.role_id from public.admins as a where a.id = (select auth.uid());
$$;

-- Does anyone have this role?
create or replace function private.role_is_in_use(target_role_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins as a where a.role_id = target_role_id);
$$;

-- May the signed-in admin create or edit roles at all?
create or replace function private.can_manage_roles()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_super_admin() or private.has_permission('roles.manage');
$$;

-- May the signed-in admin tick/untick this permission on this role?
create or replace function private.can_change_role_permission(
  target_role_id uuid,
  target_permission_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    -- System roles (super_admin) never change.
    not exists (
      select 1 from public.roles as r
      where r.id = target_role_id and r.is_system = true
    )
    and (
      -- The super admin can change any other role.
      private.is_super_admin()
      -- A role manager: not their own role, and only permissions
      -- their own role already has (not temporary ones).
      or (
        private.has_permission('roles.manage')
        and target_role_id <> private.my_role_id()
        and exists (
          select 1 from public.role_permissions as mine
          where mine.role_id = private.my_role_id()
            and mine.permission_id = target_permission_id
        )
      )
    );
$$;

revoke all on function private.my_role_id() from public;
revoke all on function private.role_is_in_use(uuid) from public;
revoke all on function private.can_manage_roles() from public;
revoke all on function private.can_change_role_permission(uuid, uuid) from public;
grant execute on function private.my_role_id() to authenticated;
grant execute on function private.role_is_in_use(uuid) to authenticated;
grant execute on function private.can_manage_roles() to authenticated;
grant execute on function private.can_change_role_permission(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- roles: super admin, or role managers within the limits above.
-- ---------------------------------------------------------------------
drop policy "Super admins can create roles" on public.roles;
drop policy "Super admins can edit non-system roles" on public.roles;
drop policy "Super admins can delete non-system roles" on public.roles;

create policy "Role managers can create roles"
on public.roles for insert
to authenticated
with check ((select private.can_manage_roles()) and is_system = false);

create policy "Role managers can edit other non-system roles"
on public.roles for update
to authenticated
using (
  (select private.can_manage_roles())
  and is_system = false
  and ((select private.is_super_admin()) or id <> (select private.my_role_id()))
)
with check (
  (select private.can_manage_roles())
  and is_system = false
  and ((select private.is_super_admin()) or id <> (select private.my_role_id()))
);

create policy "Role managers can delete unused non-system roles"
on public.roles for delete
to authenticated
using (
  is_system = false
  and (
    (select private.is_super_admin())
    or (
      (select private.has_permission('roles.manage'))
      and id <> (select private.my_role_id())
      and not private.role_is_in_use(id)
    )
  )
);

-- ---------------------------------------------------------------------
-- role_permissions
-- ---------------------------------------------------------------------
drop policy "Super admins can add permissions to non-system roles" on public.role_permissions;
drop policy "Super admins can remove permissions from non-system roles" on public.role_permissions;

create policy "Role managers can add permissions they have"
on public.role_permissions for insert
to authenticated
with check (private.can_change_role_permission(role_id, permission_id));

create policy "Role managers can remove permissions they have"
on public.role_permissions for delete
to authenticated
using (private.can_change_role_permission(role_id, permission_id));

-- ---------------------------------------------------------------------
-- create_role: make a role and give it its permissions in one go, so a
-- role is never left half-made. SECURITY INVOKER: it runs as the
-- signed-in admin, so every rule above still applies.
-- ---------------------------------------------------------------------
create or replace function public.create_role(
  role_name text,
  role_description text,
  permission_keys text[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_role_id uuid;
  added_count integer;
begin
  if coalesce(array_length(permission_keys, 1), 0) = 0 then
    raise exception 'Choose at least one permission for the role.';
  end if;

  insert into public.roles (name, description)
  values (role_name, coalesce(role_description, ''))
  returning id into new_role_id;

  insert into public.role_permissions (role_id, permission_id)
  select new_role_id, p.id
  from public.permissions as p
  where p.key = any (permission_keys);

  get diagnostics added_count = row_count;
  if added_count <> array_length(permission_keys, 1) then
    raise exception 'One of the chosen permissions does not exist.';
  end if;

  return new_role_id;
end;
$$;

revoke all on function public.create_role(text, text, text[]) from public, anon;
grant execute on function public.create_role(text, text, text[]) to authenticated;

-- ---------------------------------------------------------------------
-- temporary_access security
-- ---------------------------------------------------------------------
alter table public.temporary_access enable row level security;

-- The super admin sees everything; an admin sees their own access
-- (the app uses it to show the extra pages).
create policy "Super admins and the admin can view temporary access"
on public.temporary_access for select
to authenticated
using ((select private.is_super_admin()) or admin_id = (select auth.uid()));

-- Only the super admin gives access, and not to themselves.
create policy "Super admins can give temporary access"
on public.temporary_access for insert
to authenticated
with check ((select private.is_super_admin()) and admin_id <> (select auth.uid()));

-- Only the super admin takes it back (the trigger allows nothing else).
create policy "Super admins can take temporary access back"
on public.temporary_access for update
to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));

-- No delete policy: the history is kept.

-- Supabase gives signed-in users every right on new tables; take them
-- away first, then allow only the columns the app may send.
revoke all on public.temporary_access from anon, authenticated;
grant select on public.temporary_access to authenticated;
grant insert (admin_id, permission_id, reason, ends_at) on public.temporary_access to authenticated;
grant update (revoked_at) on public.temporary_access to authenticated;
