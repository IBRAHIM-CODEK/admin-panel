-- =====================================================================
-- Migration 2: users, verification requests, cars and drivers
--
-- Every table here:
--   * has created_at / updated_at (kept current by a trigger)
--   * has Row Level Security turned on
--   * only lets admins whose role has the right permission read or write
-- =====================================================================

-- ---------------------------------------------------------------------
-- users: customers of the Flux app (NOT admin accounts).
-- auth_user_id links to the customer's login, if they have one.
-- ---------------------------------------------------------------------
create table public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  email text not null,
  phone text,
  city text,
  status text not null default 'active',
  verification_status text not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_full_name_length check (char_length(full_name) between 1 and 120),
  constraint users_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint users_phone_format check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$'),
  constraint users_city_length check (city is null or char_length(city) <= 80),
  constraint users_status_check check (status in ('active', 'suspended', 'banned')),
  constraint users_verification_status_check
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected'))
);

create unique index users_email_key on public.users (lower(email));
create unique index users_auth_user_id_key on public.users (auth_user_id) where auth_user_id is not null;
create index users_status_idx on public.users (status);
create index users_verification_status_idx on public.users (verification_status);
create index users_created_at_idx on public.users (created_at desc);
-- Trigram indexes make the "search by name or email" box fast.
create index users_full_name_trgm_idx on public.users using gin (full_name extensions.gin_trgm_ops);
create index users_email_trgm_idx on public.users using gin (email extensions.gin_trgm_ops);

create trigger users_set_updated_at
before update on public.users
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- verification_requests: identity documents a user sent for review.
-- ---------------------------------------------------------------------
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  document_type text not null,
  document_number text not null,
  document_url text,
  status text not null default 'pending',
  rejection_reason text,
  reviewed_by uuid references public.admins (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verification_document_type_check
    check (document_type in ('national_id', 'passport', 'driving_license')),
  constraint verification_document_number_length check (char_length(document_number) between 3 and 40),
  constraint verification_document_url_format check (document_url is null or document_url ~ '^https://'),
  constraint verification_status_check check (status in ('pending', 'approved', 'rejected')),
  -- A rejection always needs a reason the user can read.
  constraint verification_rejection_needs_reason
    check (status <> 'rejected' or (rejection_reason is not null and char_length(rejection_reason) > 0))
);

create index verification_requests_user_id_idx on public.verification_requests (user_id);
create index verification_requests_reviewed_by_idx on public.verification_requests (reviewed_by);
create index verification_requests_status_created_idx
  on public.verification_requests (status, created_at desc);

create trigger verification_requests_set_updated_at
before update on public.verification_requests
for each row execute function private.set_updated_at();

-- When a request is approved or rejected, record WHO did it and WHEN.
-- This runs in the database so the browser cannot fake the reviewer.
create or replace function private.stamp_verification_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.rejection_reason := null;
    else
      new.reviewed_by := (select auth.uid());
      new.reviewed_at := now();
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_verification_review() from public;

create trigger verification_requests_stamp_review
before update on public.verification_requests
for each row execute function private.stamp_verification_review();

-- Keep users.verification_status in step with the latest request.
-- SECURITY DEFINER: a reviewer may have 'verification.review' but not
-- 'users.write', and this sync must still happen. It only touches the
-- one user the request belongs to.
create or replace function private.sync_user_verification_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_status text;
begin
  if new.status = 'approved' then
    next_status := 'verified';
  elsif new.status = 'rejected' then
    next_status := 'rejected';
  else
    next_status := 'pending';
  end if;

  update public.users
  set verification_status = next_status
  where id = new.user_id;

  return null;
end;
$$;

revoke all on function private.sync_user_verification_status() from public;

create trigger verification_requests_sync_user
after insert or update of status on public.verification_requests
for each row execute function private.sync_user_verification_status();

-- ---------------------------------------------------------------------
-- cars: vehicles in the Flux fleet.
-- ---------------------------------------------------------------------
create table public.cars (
  id uuid primary key default gen_random_uuid(),
  plate_number text not null,
  make text not null,
  model text not null,
  year integer not null,
  color text,
  seats smallint not null default 4,
  vin text,
  status text not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cars_plate_number_length check (char_length(plate_number) between 2 and 15),
  constraint cars_make_length check (char_length(make) between 1 and 60),
  constraint cars_model_length check (char_length(model) between 1 and 60),
  constraint cars_year_range check (year between 1980 and 2100),
  constraint cars_color_length check (color is null or char_length(color) <= 30),
  constraint cars_seats_range check (seats between 1 and 20),
  constraint cars_vin_format check (vin is null or vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  constraint cars_status_check check (status in ('available', 'in_use', 'maintenance', 'inactive'))
);

create unique index cars_plate_number_key on public.cars (upper(plate_number));
create unique index cars_vin_key on public.cars (vin) where vin is not null;
create index cars_status_idx on public.cars (status);
create index cars_created_at_idx on public.cars (created_at desc);
create index cars_plate_number_trgm_idx on public.cars using gin (plate_number extensions.gin_trgm_ops);

create trigger cars_set_updated_at
before update on public.cars
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- drivers: people who drive Flux cars. A car has at most one driver.
-- ---------------------------------------------------------------------
create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  email text not null,
  phone text not null,
  license_number text not null,
  license_expiry date not null,
  car_id uuid references public.cars (id) on delete set null,
  status text not null default 'pending',
  rating numeric(2, 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drivers_full_name_length check (char_length(full_name) between 1 and 120),
  constraint drivers_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint drivers_phone_format check (phone ~ '^\+?[0-9 ()-]{6,20}$'),
  constraint drivers_license_number_length check (char_length(license_number) between 4 and 30),
  constraint drivers_status_check check (status in ('pending', 'active', 'inactive', 'suspended')),
  constraint drivers_rating_range check (rating is null or rating between 0 and 5)
);

create unique index drivers_email_key on public.drivers (lower(email));
create unique index drivers_license_number_key on public.drivers (upper(license_number));
create unique index drivers_auth_user_id_key on public.drivers (auth_user_id) where auth_user_id is not null;
-- One driver per car (this unique index also serves as the car_id FK index).
create unique index drivers_car_id_key on public.drivers (car_id) where car_id is not null;
create index drivers_status_idx on public.drivers (status);
create index drivers_created_at_idx on public.drivers (created_at desc);
create index drivers_full_name_trgm_idx on public.drivers using gin (full_name extensions.gin_trgm_ops);

create trigger drivers_set_updated_at
before update on public.drivers
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.verification_requests enable row level security;
alter table public.cars enable row level security;
alter table public.drivers enable row level security;

-- users ----------------------------------------------------------------
create policy "Admins with users.read can view users"
on public.users for select
to authenticated
using ((select private.has_permission('users.read')));

create policy "Admins with users.write can create users"
on public.users for insert
to authenticated
with check ((select private.has_permission('users.write')));

create policy "Admins with users.write can edit users"
on public.users for update
to authenticated
using ((select private.has_permission('users.write')))
with check ((select private.has_permission('users.write')));

create policy "Admins with users.write can delete users"
on public.users for delete
to authenticated
using ((select private.has_permission('users.write')));

-- verification_requests --------------------------------------------------
-- Requests are created by the customer app (with its own server key) or
-- by a reviewer. They are never deleted, so the history stays complete.
create policy "Admins with verification.read can view requests"
on public.verification_requests for select
to authenticated
using ((select private.has_permission('verification.read')));

create policy "Reviewers can create requests"
on public.verification_requests for insert
to authenticated
with check ((select private.has_permission('verification.review')));

create policy "Reviewers can approve or reject requests"
on public.verification_requests for update
to authenticated
using ((select private.has_permission('verification.review')))
with check ((select private.has_permission('verification.review')));

-- cars ------------------------------------------------------------------
create policy "Admins with cars.read can view cars"
on public.cars for select
to authenticated
using ((select private.has_permission('cars.read')));

create policy "Admins with cars.write can create cars"
on public.cars for insert
to authenticated
with check ((select private.has_permission('cars.write')));

create policy "Admins with cars.write can edit cars"
on public.cars for update
to authenticated
using ((select private.has_permission('cars.write')))
with check ((select private.has_permission('cars.write')));

create policy "Admins with cars.write can delete cars"
on public.cars for delete
to authenticated
using ((select private.has_permission('cars.write')));

-- drivers ---------------------------------------------------------------
create policy "Admins with drivers.read can view drivers"
on public.drivers for select
to authenticated
using ((select private.has_permission('drivers.read')));

create policy "Admins with drivers.write can create drivers"
on public.drivers for insert
to authenticated
with check ((select private.has_permission('drivers.write')));

create policy "Admins with drivers.write can edit drivers"
on public.drivers for update
to authenticated
using ((select private.has_permission('drivers.write')))
with check ((select private.has_permission('drivers.write')));

create policy "Admins with drivers.write can delete drivers"
on public.drivers for delete
to authenticated
using ((select private.has_permission('drivers.write')));

-- ---------------------------------------------------------------------
-- Table privileges (signed-out visitors get nothing).
-- ---------------------------------------------------------------------
revoke all on public.users, public.verification_requests, public.cars, public.drivers from anon;
revoke all on public.users, public.verification_requests, public.cars, public.drivers from authenticated;

grant select, insert, update, delete on public.users to authenticated;
grant select, insert, update, delete on public.cars to authenticated;
grant select, insert, update, delete on public.drivers to authenticated;

-- Reviewers may only change the review fields, never the document itself.
grant select, insert on public.verification_requests to authenticated;
grant update (status, rejection_reason) on public.verification_requests to authenticated;
