-- =====================================================================
-- Branches, and the rental details of each car.
--
--   * branches: the places where customers pick up and return cars.
--   * cars get what a rental business needs to know about a car:
--     category, gearbox, fuel, price per day, odometer, home branch,
--     registration and insurance expiry, and a photo for the website.
--
-- The future customer app and website read the same tables, so prices
-- and car details live here, not in the admin panel's code.
-- =====================================================================

-- ---------------------------------------------------------------------
-- branches
-- ---------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  city text not null,
  phone text,
  -- Shown to customers, e.g. "Mon-Fri 8am-6pm, Sat 9am-1pm".
  opening_hours text,
  -- Inactive branches are kept for old bookings but can't take new ones.
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint branches_name_length check (char_length(name) between 2 and 80),
  constraint branches_address_length check (char_length(address) between 3 and 200),
  constraint branches_city_length check (char_length(city) between 2 and 80),
  constraint branches_phone_format check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$'),
  constraint branches_opening_hours_length check (opening_hours is null or char_length(opening_hours) <= 200)
);

create unique index branches_name_key on public.branches (lower(name));

create trigger branches_set_updated_at
before update on public.branches
for each row execute function private.set_updated_at();

create trigger branches_audit after insert or update or delete on public.branches
for each row execute function private.log_row_change();

alter table public.branches enable row level security;

create policy "Admins with branches.read can view branches"
on public.branches for select
to authenticated
using ((select private.has_permission('branches.read')));

create policy "Admins with branches.write can create branches"
on public.branches for insert
to authenticated
with check ((select private.has_permission('branches.write')));

create policy "Admins with branches.write can edit branches"
on public.branches for update
to authenticated
using ((select private.has_permission('branches.write')))
with check ((select private.has_permission('branches.write')));

create policy "Admins with branches.write can delete branches"
on public.branches for delete
to authenticated
using ((select private.has_permission('branches.write')));

revoke all on public.branches from anon, authenticated;
grant select, insert, update, delete on public.branches to authenticated;

-- ---------------------------------------------------------------------
-- New car columns. Existing cars get sensible defaults; the seed and
-- the admins fill in the real values.
-- ---------------------------------------------------------------------
alter table public.cars
  add column category text not null default 'economy',
  add column transmission text not null default 'automatic',
  add column fuel_type text not null default 'petrol',
  add column daily_rate numeric(10, 2) not null default 0,
  add column odometer_km integer not null default 0,
  add column branch_id uuid references public.branches (id) on delete set null,
  add column registration_expiry date,
  add column insurance_expiry date,
  add column image_url text;

alter table public.cars
  add constraint cars_category_check
    check (category in ('economy', 'compact', 'midsize', 'suv', 'van', 'luxury')),
  add constraint cars_transmission_check check (transmission in ('automatic', 'manual')),
  add constraint cars_fuel_type_check check (fuel_type in ('petrol', 'diesel', 'hybrid', 'electric')),
  add constraint cars_daily_rate_range check (daily_rate between 0 and 10000),
  add constraint cars_odometer_range check (odometer_km between 0 and 2000000),
  add constraint cars_image_url_format check (image_url is null or image_url ~ '^https://');

create index cars_branch_id_idx on public.cars (branch_id);
create index cars_category_idx on public.cars (category);
