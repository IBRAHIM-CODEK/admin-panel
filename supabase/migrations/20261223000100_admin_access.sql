-- =====================================================================
-- Migration 1: admin access control
--
-- What this file creates:
--   * a "private" schema for helper functions (NOT exposed by the API)
--   * a shared trigger that keeps "updated_at" current
--   * roles, permissions and role_permissions (who can do what)
--   * admins (one row per admin account, linked to auth.users)
--   * private.is_active_admin() and private.has_permission() helpers
--     that every Row Level Security (RLS) policy uses
--
-- Security model in one sentence:
--   A signed-in person can only read or change data when they have an
--   ACTIVE row in public.admins AND their role grants the permission
--   the policy asks for (for example 'users.read').
-- =====================================================================

-- pg_trgm lets us index "ILIKE '%text%'" searches.
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Private schema: functions here cannot be called through the REST API
-- because Supabase only exposes the "public" schema.
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Shared trigger: set updated_at to now() on every UPDATE.
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;

-- ---------------------------------------------------------------------
-- roles: named groups of permissions (super_admin, support, ...)
-- ---------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  -- System roles are created by migrations and cannot be deleted or
  -- have their permissions changed from the admin panel.
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roles_name_format check (name ~ '^[a-z][a-z_]{1,39}$'),
  constraint roles_description_length check (char_length(description) <= 300)
);

create unique index roles_name_key on public.roles (name);

create trigger roles_set_updated_at
before update on public.roles
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- permissions: the fixed list of things an admin can be allowed to do.
-- Rows are added by migrations only (the app reads them, never writes).
-- ---------------------------------------------------------------------
create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  group_name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint permissions_key_format check (key ~ '^[a-z_]+\.[a-z_]+$')
);

create unique index permissions_key_key on public.permissions (key);

create trigger permissions_set_updated_at
before update on public.permissions
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- role_permissions: which permissions each role has (many-to-many).
-- ---------------------------------------------------------------------
create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

-- The primary key already indexes role_id first, so add one for permission_id.
create index role_permissions_permission_id_idx on public.role_permissions (permission_id);

create trigger role_permissions_set_updated_at
before update on public.role_permissions
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- admins: people who can sign in to this admin panel.
-- The id is the same as the auth.users id of that person.
--
-- New accounts start as 'pending' with no role. Another admin with the
-- 'admins.write' permission must give them a role and set them active.
-- ---------------------------------------------------------------------
create table public.admins (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role_id uuid references public.roles (id) on delete set null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admins_status_check check (status in ('pending', 'active', 'suspended')),
  constraint admins_full_name_length check (char_length(full_name) <= 120),
  -- An active admin must always have a role.
  constraint admins_active_needs_role check (status <> 'active' or role_id is not null)
);

create unique index admins_email_key on public.admins (lower(email));
create index admins_role_id_idx on public.admins (role_id);
create index admins_status_idx on public.admins (status);

create trigger admins_set_updated_at
before update on public.admins
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Helper: is the signed-in person an active admin?
--
-- SECURITY DEFINER is needed so the function can read public.admins
-- without being blocked by the RLS policies on public.admins (which
-- themselves call this function). It lives in the private schema, sets
-- an empty search_path and only ever looks at the caller's own row.
-- ---------------------------------------------------------------------
create or replace function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins as a
    where a.id = (select auth.uid())
      and a.status = 'active'
      and a.role_id is not null
  );
$$;

-- ---------------------------------------------------------------------
-- Helper: does the signed-in admin have this permission?
-- Example: private.has_permission('users.read')
-- ---------------------------------------------------------------------
create or replace function private.has_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins as a
    join public.role_permissions as rp on rp.role_id = a.role_id
    join public.permissions as p on p.id = rp.permission_id
    where a.id = (select auth.uid())
      and a.status = 'active'
      and p.key = permission_key
  );
$$;

-- Only signed-in users may run the helpers (policies need EXECUTE).
revoke all on function private.is_active_admin() from public;
revoke all on function private.has_permission(text) from public;
grant execute on function private.is_active_admin() to authenticated;
grant execute on function private.has_permission(text) to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.admins enable row level security;

-- roles ---------------------------------------------------------------
create policy "Active admins can view roles"
on public.roles for select
to authenticated
using ((select private.is_active_admin()));

create policy "Role managers can create roles"
on public.roles for insert
to authenticated
with check ((select private.has_permission('roles.manage')) and is_system = false);

create policy "Role managers can edit non-system roles"
on public.roles for update
to authenticated
using ((select private.has_permission('roles.manage')) and is_system = false)
with check ((select private.has_permission('roles.manage')) and is_system = false);

create policy "Role managers can delete non-system roles"
on public.roles for delete
to authenticated
using ((select private.has_permission('roles.manage')) and is_system = false);

-- permissions (read only) ----------------------------------------------
create policy "Active admins can view permissions"
on public.permissions for select
to authenticated
using ((select private.is_active_admin()));

-- role_permissions -----------------------------------------------------
create policy "Active admins can view role permissions"
on public.role_permissions for select
to authenticated
using ((select private.is_active_admin()));

create policy "Role managers can add permissions to non-system roles"
on public.role_permissions for insert
to authenticated
with check (
  (select private.has_permission('roles.manage'))
  and not exists (
    select 1 from public.roles as r
    where r.id = role_permissions.role_id and r.is_system = true
  )
);

create policy "Role managers can remove permissions from non-system roles"
on public.role_permissions for delete
to authenticated
using (
  (select private.has_permission('roles.manage'))
  and not exists (
    select 1 from public.roles as r
    where r.id = role_permissions.role_id and r.is_system = true
  )
);

-- admins ---------------------------------------------------------------
create policy "Admins can view their own row, admin readers can view all"
on public.admins for select
to authenticated
using (
  id = (select auth.uid())
  or (select private.has_permission('admins.read'))
);

-- A signed-in person may ask for access by creating their OWN row, but
-- only as 'pending', with no role, and with their real sign-in email.
create policy "Signed-in users can request admin access for themselves"
on public.admins for insert
to authenticated
with check (
  id = (select auth.uid())
  and status = 'pending'
  and role_id is null
  and lower(email) = lower((select auth.jwt() ->> 'email'))
);

-- Admin managers can change OTHER admins (never themselves, so nobody
-- can give themselves a bigger role).
create policy "Admin managers can edit other admins"
on public.admins for update
to authenticated
using ((select private.has_permission('admins.write')) and id <> (select auth.uid()))
with check ((select private.has_permission('admins.write')) and id <> (select auth.uid()));

create policy "Admin managers can remove other admins"
on public.admins for delete
to authenticated
using ((select private.has_permission('admins.write')) and id <> (select auth.uid()));

-- ---------------------------------------------------------------------
-- Table privileges. The anonymous (signed-out) role gets nothing.
-- Column lists stop anyone from changing ids, emails or the is_system flag.
-- ---------------------------------------------------------------------
revoke all on public.roles, public.permissions, public.role_permissions, public.admins from anon;
revoke all on public.roles, public.permissions, public.role_permissions, public.admins from authenticated;

grant select, insert, delete on public.roles to authenticated;
grant update (name, description) on public.roles to authenticated;

grant select on public.permissions to authenticated;

grant select, insert, delete on public.role_permissions to authenticated;

grant select, insert, delete on public.admins to authenticated;
grant update (full_name, role_id, status) on public.admins to authenticated;

-- ---------------------------------------------------------------------
-- Reference data: the permission list and the built-in roles.
-- ---------------------------------------------------------------------
insert into public.permissions (key, group_name, description) values
  ('users.read',           'Users',         'View users'),
  ('users.write',          'Users',         'Create, edit and delete users'),
  ('verification.read',    'Users',         'View identity verification requests'),
  ('verification.review',  'Users',         'Approve or reject verification requests'),
  ('cars.read',            'Cars',          'View cars'),
  ('cars.write',           'Cars',          'Create, edit and delete cars'),
  ('drivers.read',         'Drivers',       'View drivers'),
  ('drivers.write',        'Drivers',       'Create, edit and delete drivers'),
  ('locations.read',       'Operations',    'View car and driver locations'),
  ('complaints.read',      'Operations',    'View car and driver complaints'),
  ('complaints.write',     'Operations',    'Create, update and resolve complaints'),
  ('queries.read',         'Operations',    'View car queries'),
  ('queries.write',        'Operations',    'Answer and close car queries'),
  ('notifications.read',   'Notifications', 'View notifications'),
  ('notifications.write',  'Notifications', 'Create and send notifications'),
  ('admins.read',          'Admins',        'View admin accounts'),
  ('admins.write',         'Admins',        'Approve, edit and remove other admins'),
  ('roles.manage',         'Admins',        'Create roles and change their permissions'),
  ('logs.read',            'Admins',        'View the audit log');

insert into public.roles (name, description, is_system) values
  ('super_admin', 'Full access to everything, including roles and admins.', true),
  ('admin',       'Manages day-to-day data. Cannot manage admins or roles.', false),
  ('support',     'Handles complaints, queries and verification.', false),
  ('viewer',      'Read-only access to operational data.', false);

-- super_admin: every permission
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles as r
cross join public.permissions as p
where r.name = 'super_admin';

-- admin: everything except managing admins and roles
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles as r
cross join public.permissions as p
where r.name = 'admin'
  and p.key not in ('admins.write', 'roles.manage');

-- support: read operational data, handle complaints, queries, verification
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles as r
cross join public.permissions as p
where r.name = 'support'
  and p.key in (
    'users.read', 'verification.read', 'verification.review',
    'cars.read', 'drivers.read', 'locations.read',
    'complaints.read', 'complaints.write',
    'queries.read', 'queries.write',
    'notifications.read'
  );

-- viewer: read-only, no admin or audit data
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles as r
cross join public.permissions as p
where r.name = 'viewer'
  and p.key like '%.read'
  and p.key not in ('admins.read', 'logs.read');
