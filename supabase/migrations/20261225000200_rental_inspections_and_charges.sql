-- =====================================================================
-- Running a rental properly: licence checks, the rental agreement,
-- handover and return inspections, and extra charges worked out
-- automatically when the car comes back.
--
-- 1. Customers get driver licence details and a date of birth.
-- 2. rental_settings: ONE row with the fees and rules the business
--    uses (late returns, fuel, cleaning, km allowance, minimum age) and
--    the rental agreement text. Admins with pricing.manage change it.
-- 3. booking_inspections: what the car looked like when it left
--    ("handover") and when it came back ("return"). Never changed.
-- 4. booking_charges: extra money a booking owes (late return, fuel,
--    extra km, cleaning, damage, fines...). Some are added by the
--    database at return; admins add others. A charge is never deleted:
--    it is waived, with a reason.
-- 5. Bookings remember the agreement the customer signed.
-- 6. public.hand_over_car() and public.take_back_car() do a handover or
--    a return in one step (inspection + booking + charges). A booking
--    can only become "active" or "completed" through them, so no car
--    leaves without a licence check, a signed agreement and an
--    inspection.
-- 7. send_expiry_reminders() also warns about customers whose licence
--    runs out before (or soon after) an upcoming rental.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Customer licence
-- ---------------------------------------------------------------------
alter table public.users
  add column licence_number text,
  -- Australian state or territory that issued it.
  add column licence_state text,
  add column licence_expiry date,
  add column date_of_birth date;

alter table public.users
  add constraint users_licence_number_length
    check (licence_number is null or char_length(licence_number) between 4 and 20),
  add constraint users_licence_state_check
    check (licence_state is null
      or licence_state in ('ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA')),
  add constraint users_date_of_birth_range
    check (date_of_birth is null or date_of_birth between date '1900-01-01' and current_date);

create index users_licence_expiry_idx on public.users (licence_expiry) where deleted_at is null;

-- ---------------------------------------------------------------------
-- 2. rental_settings (one row)
-- ---------------------------------------------------------------------
create table public.rental_settings (
  -- Always true: there is only ever one row.
  id boolean primary key default true,
  -- A car returned within this many minutes after the booked time is
  -- not late.
  late_grace_minutes integer not null default 60,
  -- Charged per percent of fuel (or battery) missing at return.
  refuel_fee_per_percent numeric(10, 2) not null default 1.50,
  -- Charged when a car comes back dirty.
  cleaning_fee numeric(10, 2) not null default 80,
  -- Free kilometres per rental day. 0 = unlimited.
  daily_km_allowance integer not null default 300,
  -- Charged per km over the allowance.
  extra_km_fee numeric(10, 2) not null default 0.25,
  -- Customers younger than this can't take a car.
  minimum_driver_age integer not null default 21,
  -- Added when a traffic fine is charged to the customer.
  fine_admin_fee numeric(10, 2) not null default 25,
  -- The agreement the customer signs at handover. Change the version
  -- whenever the text changes; each booking keeps the version signed.
  agreement_version text not null default '1.0',
  agreement_text text not null,
  updated_by uuid references public.admins (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint rental_settings_one_row check (id),
  constraint rental_settings_late_grace_range check (late_grace_minutes between 0 and 1440),
  constraint rental_settings_refuel_fee_range check (refuel_fee_per_percent between 0 and 100),
  constraint rental_settings_cleaning_fee_range check (cleaning_fee between 0 and 10000),
  constraint rental_settings_km_allowance_range check (daily_km_allowance between 0 and 10000),
  constraint rental_settings_extra_km_fee_range check (extra_km_fee between 0 and 100),
  constraint rental_settings_minimum_age_range check (minimum_driver_age between 16 and 99),
  constraint rental_settings_fine_fee_range check (fine_admin_fee between 0 and 1000),
  constraint rental_settings_agreement_version_length
    check (char_length(agreement_version) between 1 and 20),
  constraint rental_settings_agreement_text_length
    check (char_length(agreement_text) between 20 and 20000)
);

insert into public.rental_settings (agreement_text) values (
'1. The renter must hold a full driver licence that is valid for the whole rental, and be at least the minimum age.
2. Only the renter may drive the vehicle unless another driver is named on this agreement.
3. Return the vehicle at the booked time and branch. Late returns are charged at the daily rate for each day or part day.
4. Return the vehicle with the same fuel or battery level. Missing fuel or charge is billed per percent.
5. Kilometres over the daily allowance are billed per km.
6. Return the vehicle clean. A cleaning fee applies if it needs more than a normal clean.
7. The renter pays for damage, up to the insurance excess, and for any loss not covered by insurance.
8. The renter is responsible for all traffic and parking fines and tolls during the rental. An admin fee applies to each fine.
9. No smoking, no pets without approval, and no off-road driving.
10. The deposit is returned after the vehicle is checked, minus any amounts owing.'
);

create trigger rental_settings_set_updated_at
before update on public.rental_settings
for each row execute function private.set_updated_at();

create trigger rental_settings_audit after insert or update or delete on public.rental_settings
for each row execute function private.log_row_change();

-- Stamp who changed the settings.
create or replace function private.stamp_rental_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  return new;
end;
$$;

revoke all on function private.stamp_rental_settings() from public;

create trigger rental_settings_stamp
before update on public.rental_settings
for each row execute function private.stamp_rental_settings();

alter table public.rental_settings enable row level security;

-- Every active admin may read the rules (the booking pages show them).
create policy "Active admins can view rental settings"
on public.rental_settings for select
to authenticated
using ((select private.is_active_admin()));

create policy "Admins with pricing.manage can change rental settings"
on public.rental_settings for update
to authenticated
using ((select private.has_permission('pricing.manage')))
with check ((select private.has_permission('pricing.manage')));

revoke all on public.rental_settings from anon, authenticated;
grant select on public.rental_settings to authenticated;
grant update (late_grace_minutes, refuel_fee_per_percent, cleaning_fee, daily_km_allowance,
  extra_km_fee, minimum_driver_age, fine_admin_fee, agreement_version, agreement_text)
  on public.rental_settings to authenticated;

-- ---------------------------------------------------------------------
-- 3. booking_inspections
-- ---------------------------------------------------------------------
create table public.booking_inspections (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  -- handover: as the car leaves.  return: as it comes back.
  stage text not null,
  odometer_km integer not null,
  -- Fuel, or battery for electric cars, in percent.
  fuel_percent smallint not null,
  cleanliness text not null,
  -- The checklist. false = a problem (described in damage_notes).
  exterior_ok boolean not null,
  interior_ok boolean not null,
  tyres_ok boolean not null,
  lights_ok boolean not null,
  damage_notes text,
  inspected_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint booking_inspections_one_per_stage unique (booking_id, stage),
  constraint booking_inspections_stage_check check (stage in ('handover', 'return')),
  constraint booking_inspections_odometer_range check (odometer_km between 0 and 2000000),
  constraint booking_inspections_fuel_range check (fuel_percent between 0 and 100),
  constraint booking_inspections_cleanliness_check
    check (cleanliness in ('clean', 'acceptable', 'dirty')),
  constraint booking_inspections_damage_notes_length
    check (damage_notes is null or char_length(damage_notes) <= 2000)
);

create index booking_inspections_inspected_by_idx on public.booking_inspections (inspected_by);

create trigger booking_inspections_audit after insert or update or delete on public.booking_inspections
for each row execute function private.log_row_change();

alter table public.booking_inspections enable row level security;

create policy "Admins with bookings.read can view inspections"
on public.booking_inspections for select
to authenticated
using ((select private.has_permission('bookings.read')));

-- No insert, update or delete for anyone: hand_over_car() and
-- take_back_car() write them, and they are never changed.
revoke all on public.booking_inspections from anon, authenticated;
grant select on public.booking_inspections to authenticated;

-- ---------------------------------------------------------------------
-- 4. booking_charges
-- ---------------------------------------------------------------------
create table public.booking_charges (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  kind text not null,
  description text not null,
  amount numeric(10, 2) not null,
  -- true = added by the database at return (late, fuel, km, cleaning).
  is_automatic boolean not null default false,
  -- A waived charge stays on the booking but isn't owed.
  waived_at timestamptz,
  waived_by uuid references public.admins (id) on delete set null,
  waive_reason text,
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_charges_kind_check check (kind in
    ('late_return', 'fuel', 'extra_km', 'cleaning', 'damage', 'traffic_fine', 'toll', 'other')),
  constraint booking_charges_description_length check (char_length(description) between 1 and 300),
  constraint booking_charges_amount_range check (amount > 0 and amount <= 100000),
  constraint booking_charges_waive_needs_reason
    check (waived_at is null or (waive_reason is not null and char_length(waive_reason) >= 3))
);

create index booking_charges_booking_id_idx on public.booking_charges (booking_id);
create index booking_charges_created_at_idx on public.booking_charges (created_at desc);
create index booking_charges_created_by_idx on public.booking_charges (created_by);
create index booking_charges_waived_by_idx on public.booking_charges (waived_by);

create trigger booking_charges_set_updated_at
before update on public.booking_charges
for each row execute function private.set_updated_at();

create trigger booking_charges_audit after insert or update or delete on public.booking_charges
for each row execute function private.log_row_change();

-- Fill in who added it, and only allow charges on bookings that are
-- going ahead or done.
create or replace function private.check_booking_charge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_status text;
begin
  new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));

  select booking.status into booking_status
  from public.bookings as booking where booking.id = new.booking_id;

  if booking_status not in ('confirmed', 'active', 'completed') then
    raise exception 'Charges can only be added to confirmed, active or completed bookings.';
  end if;

  -- Only the database adds automatic charges.
  if (select auth.uid()) is not null and current_setting('flux.rental_step', true) is distinct from 'on' then
    new.is_automatic := false;
  end if;

  return new;
end;
$$;

revoke all on function private.check_booking_charge() from public;

create trigger booking_charges_check
before insert on public.booking_charges
for each row execute function private.check_booking_charge();

alter table public.booking_charges enable row level security;

create policy "Admins with bookings.read can view charges"
on public.booking_charges for select
to authenticated
using ((select private.has_permission('bookings.read')));

create policy "Admins with bookings.write can add charges"
on public.booking_charges for insert
to authenticated
with check ((select private.has_permission('bookings.write')));

-- No update or delete: waive_booking_charge() waives a charge.
revoke all on public.booking_charges from anon, authenticated;
grant select on public.booking_charges to authenticated;
grant insert (booking_id, kind, description, amount) on public.booking_charges to authenticated;

-- Waive a charge (it stays on the booking, marked waived, with the
-- reason). Needs payments.write: it changes what the customer owes.
create or replace function public.waive_booking_charge(charge_id uuid, waive_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('payments.write') then
    raise exception 'You need payment access to waive a charge.' using errcode = '42501';
  end if;
  if waive_reason is null or char_length(trim(waive_reason)) < 3 then
    raise exception 'Say why the charge is waived (at least 3 characters).';
  end if;

  update public.booking_charges as charge
  set waived_at = now(),
      waived_by = (select auth.uid()),
      waive_reason = trim(waive_booking_charge.waive_reason)
  where charge.id = charge_id and charge.waived_at is null;

  if not found then
    raise exception 'This charge doesn''t exist or is already waived.';
  end if;
end;
$$;

revoke all on function public.waive_booking_charge(uuid, text) from public, anon;
grant execute on function public.waive_booking_charge(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. The agreement on the booking
-- ---------------------------------------------------------------------
alter table public.bookings
  add column agreement_version text,
  -- The name the customer typed (or signed) to accept it.
  add column agreement_signed_name text,
  add column agreement_signed_at timestamptz;

alter table public.bookings
  add constraint bookings_agreement_signed_name_length
    check (agreement_signed_name is null or char_length(agreement_signed_name) between 2 and 120);

-- ---------------------------------------------------------------------
-- 6. Handover and return
-- ---------------------------------------------------------------------

-- A booking only becomes active / completed through hand_over_car()
-- and take_back_car(), which set flux.rental_step for the moment they
-- change it. Requests without a signed-in admin (the seed, a trusted
-- backend) are not checked.
create or replace function private.guard_rental_steps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or current_setting('flux.rental_step', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' and new.status in ('active', 'completed') then
    raise exception 'Create the booking as pending or confirmed, then hand the car over.';
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'active' then
      raise exception 'Use "Hand over car" so the licence, agreement and inspection are recorded.';
    end if;
    if new.status = 'completed' then
      raise exception 'Use "Take back car" so the return inspection and charges are recorded.';
    end if;
  end if;

  -- The readings belong to the inspections.
  if tg_op = 'UPDATE' and (new.odometer_out is distinct from old.odometer_out
      or new.odometer_in is distinct from old.odometer_in) then
    raise exception 'Odometer readings are recorded by the handover and return inspections.';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_rental_steps() from public;

create trigger bookings_guard_rental_steps
before insert or update on public.bookings
for each row execute function private.guard_rental_steps();

-- Why a customer can't take a car (null = they can). Checks the
-- licence is entered, valid until the car is due back, and the
-- customer is old enough.
create or replace function private.driver_problem(customer_id uuid, due_back timestamptz)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users%rowtype;
  minimum_age integer;
begin
  select * into customer from public.users where id = customer_id;
  select settings.minimum_driver_age into minimum_age from public.rental_settings as settings;

  if customer.licence_number is null or customer.licence_expiry is null then
    return 'Add the customer''s driver licence number and expiry on their page first.';
  end if;
  if customer.licence_expiry < due_back::date then
    return 'The customer''s driver licence expires on ' || to_char(customer.licence_expiry, 'FMDD Mon YYYY')
      || ', before the car is due back.';
  end if;
  if customer.date_of_birth is null then
    return 'Add the customer''s date of birth on their page first (to check their age).';
  end if;
  if customer.date_of_birth > (current_date - make_interval(years => minimum_age))::date then
    return 'The customer is younger than ' || minimum_age || ', the minimum age to rent.';
  end if;
  if customer.status <> 'active' then
    return 'The customer''s account is ' || customer.status || '.';
  end if;
  return null;
end;
$$;

revoke all on function private.driver_problem(uuid, timestamptz) from public;

-- For the booking page: why this booking can't be handed over yet.
create or replace function public.booking_driver_problem(target_booking_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  booking public.bookings%rowtype;
begin
  if not private.has_permission('bookings.read') then
    raise exception 'You can''t see bookings.' using errcode = '42501';
  end if;
  select * into booking from public.bookings where id = target_booking_id;
  if not found then
    raise exception 'Booking not found.';
  end if;
  return private.driver_problem(booking.user_id, booking.return_at);
end;
$$;

revoke all on function public.booking_driver_problem(uuid) from public, anon;
grant execute on function public.booking_driver_problem(uuid) to authenticated;

-- Hand the car to the customer: check the driver, record the signed
-- agreement and the handover inspection, and mark the booking active.
-- security definer: inspections can't be written directly. It checks
-- bookings.write itself. A change reason is needed, as for any update.
create or replace function public.hand_over_car(
  target_booking_id uuid,
  odometer_km integer,
  fuel_percent integer,
  cleanliness text,
  exterior_ok boolean,
  interior_ok boolean,
  tyres_ok boolean,
  lights_ok boolean,
  damage_notes text,
  signed_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking public.bookings%rowtype;
  problem text;
  current_version text;
begin
  if not private.has_permission('bookings.write') then
    raise exception 'You can''t hand over cars.' using errcode = '42501';
  end if;

  select * into booking from public.bookings where id = target_booking_id for update;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if booking.status <> 'confirmed' then
    raise exception 'Only a confirmed booking can be handed over (this one is %).', replace(booking.status, '_', ' ');
  end if;

  problem := private.driver_problem(booking.user_id, booking.return_at);
  if problem is not null then
    raise exception '%', problem;
  end if;

  if signed_name is null or char_length(trim(signed_name)) < 2 then
    raise exception 'The customer must sign the rental agreement (type their full name).';
  end if;

  select settings.agreement_version into current_version from public.rental_settings as settings;

  insert into public.booking_inspections (booking_id, stage, odometer_km, fuel_percent, cleanliness,
    exterior_ok, interior_ok, tyres_ok, lights_ok, damage_notes, inspected_by)
  values (target_booking_id, 'handover', hand_over_car.odometer_km, hand_over_car.fuel_percent,
    hand_over_car.cleanliness, hand_over_car.exterior_ok, hand_over_car.interior_ok,
    hand_over_car.tyres_ok, hand_over_car.lights_ok, nullif(trim(hand_over_car.damage_notes), ''),
    (select auth.uid()));

  perform set_config('flux.rental_step', 'on', true);
  update public.bookings
  set status = 'active',
      odometer_out = hand_over_car.odometer_km,
      agreement_version = current_version,
      agreement_signed_name = trim(signed_name),
      agreement_signed_at = now()
  where id = target_booking_id;
  perform set_config('flux.rental_step', 'off', true);
end;
$$;

revoke all on function public.hand_over_car(uuid, integer, integer, text, boolean, boolean, boolean,
  boolean, text, text) from public, anon;
grant execute on function public.hand_over_car(uuid, integer, integer, text, boolean, boolean, boolean,
  boolean, text, text) to authenticated;

-- Take the car back: record the return inspection, complete the
-- booking, and add the charges the rules call for. damage_amount > 0
-- adds a damage charge too. Returns how many charges were added.
create or replace function public.take_back_car(
  target_booking_id uuid,
  odometer_km integer,
  fuel_percent integer,
  cleanliness text,
  exterior_ok boolean,
  interior_ok boolean,
  tyres_ok boolean,
  lights_ok boolean,
  damage_notes text,
  damage_amount numeric default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking public.bookings%rowtype;
  settings public.rental_settings%rowtype;
  handover public.booking_inspections%rowtype;
  late_by interval;
  late_days integer;
  driven_km integer;
  free_km integer;
  missing_percent integer;
  charge_count integer := 0;
begin
  if not private.has_permission('bookings.write') then
    raise exception 'You can''t take back cars.' using errcode = '42501';
  end if;

  select * into booking from public.bookings where id = target_booking_id for update;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if booking.status <> 'active' then
    raise exception 'Only an active booking can be taken back (this one is %).', replace(booking.status, '_', ' ');
  end if;
  if booking.odometer_out is not null and take_back_car.odometer_km < booking.odometer_out then
    raise exception 'The car left with % km, so the reading can''t be lower.', booking.odometer_out;
  end if;
  if damage_amount is not null and (damage_amount < 0 or damage_amount > 100000) then
    raise exception 'The damage amount must be between 0 and 100000.';
  end if;

  select * into settings from public.rental_settings;
  select * into handover from public.booking_inspections as inspection
  where inspection.booking_id = target_booking_id and inspection.stage = 'handover';

  insert into public.booking_inspections (booking_id, stage, odometer_km, fuel_percent, cleanliness,
    exterior_ok, interior_ok, tyres_ok, lights_ok, damage_notes, inspected_by)
  values (target_booking_id, 'return', take_back_car.odometer_km, take_back_car.fuel_percent,
    take_back_car.cleanliness, take_back_car.exterior_ok, take_back_car.interior_ok,
    take_back_car.tyres_ok, take_back_car.lights_ok, nullif(trim(take_back_car.damage_notes), ''),
    (select auth.uid()));

  perform set_config('flux.rental_step', 'on', true);

  update public.bookings
  set status = 'completed', odometer_in = take_back_car.odometer_km
  where id = target_booking_id;

  -- Late: every started day after the grace time costs a day.
  -- (2 days and 10 minutes late with 60 minutes' grace = 2 days.)
  late_by := now() - booking.return_at - make_interval(mins => settings.late_grace_minutes);
  if late_by > interval '0' then
    late_days := ceil(extract(epoch from late_by) / 86400)::int;
    insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
    values (target_booking_id, 'late_return',
      'Returned ' || late_days || ' day' || case when late_days = 1 then '' else 's' end || ' late',
      late_days * booking.daily_rate, true);
    charge_count := charge_count + 1;
  end if;

  -- Fuel or battery missing compared with the handover.
  if handover.id is not null then
    missing_percent := handover.fuel_percent - take_back_car.fuel_percent;
    if missing_percent > 0 and settings.refuel_fee_per_percent > 0 then
      insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
      values (target_booking_id, 'fuel',
        'Fuel / charge returned at ' || take_back_car.fuel_percent || '% (left at '
          || handover.fuel_percent || '%)',
        missing_percent * settings.refuel_fee_per_percent, true);
      charge_count := charge_count + 1;
    end if;
  end if;

  -- Kilometres over the allowance.
  if settings.daily_km_allowance > 0 and booking.odometer_out is not null then
    driven_km := take_back_car.odometer_km - booking.odometer_out;
    free_km := settings.daily_km_allowance * booking.rental_days;
    if driven_km > free_km and settings.extra_km_fee > 0 then
      insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
      values (target_booking_id, 'extra_km',
        (driven_km - free_km) || ' km over the ' || free_km || ' km allowance',
        (driven_km - free_km) * settings.extra_km_fee, true);
      charge_count := charge_count + 1;
    end if;
  end if;

  -- Cleaning.
  if take_back_car.cleanliness = 'dirty' and settings.cleaning_fee > 0 then
    insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
    values (target_booking_id, 'cleaning', 'Car returned dirty', settings.cleaning_fee, true);
    charge_count := charge_count + 1;
  end if;

  -- Damage the admin priced.
  if damage_amount > 0 then
    insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
    values (target_booking_id, 'damage',
      coalesce(left(nullif(trim(take_back_car.damage_notes), ''), 300), 'Damage found at return'),
      damage_amount, false);
    charge_count := charge_count + 1;
  end if;

  perform set_config('flux.rental_step', 'off', true);
  return charge_count;
end;
$$;

revoke all on function public.take_back_car(uuid, integer, integer, text, boolean, boolean, boolean,
  boolean, text, numeric) from public, anon;
grant execute on function public.take_back_car(uuid, integer, integer, text, boolean, boolean, boolean,
  boolean, text, numeric) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Licence reminders in the bell
-- ---------------------------------------------------------------------
alter table public.admin_notifications
  -- The customer a reminder is about.
  add column user_id uuid references public.users (id) on delete cascade;

create index admin_notifications_user_id_idx on public.admin_notifications (user_id);

-- Same as before (20261225000100), plus: customers with a booking in
-- the next 30 days whose licence is missing or runs out before the car
-- is due back. These go to admins with bookings.write.
create or replace function public.send_expiry_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent_count integer;
  warning_date date := current_date + private.expiry_warning_days();
begin
  if (select auth.uid()) is not null and not exists (
    select 1 from public.admins as admin
    where admin.id = (select auth.uid())
      and admin.status = 'active'
      and admin.deleted_at is null
  ) then
    raise exception 'Only active admins can do this.' using errcode = '42501';
  end if;

  with due_items as (
    select
      'cars.write' as permission_key,
      car.id as car_id,
      null::uuid as user_id,
      'car:' || car.id || ':registration:' || car.registration_expiry as reminder_key,
      car.plate_number || ': registration ' ||
        case when car.registration_expiry < current_date then 'has expired'
          else 'expires soon' end as title,
      'Registration ' ||
        case when car.registration_expiry < current_date then 'expired on '
          else 'expires on ' end ||
        to_char(car.registration_expiry, 'FMDD Mon YYYY') ||
        '. Renew it and update the date on the car.' as body
    from public.cars as car
    where car.deleted_at is null
      and car.status <> 'inactive'
      and car.registration_expiry <= warning_date

    union all

    select
      'cars.write',
      car.id,
      null,
      'car:' || car.id || ':insurance:' || car.insurance_expiry,
      car.plate_number || ': insurance ' ||
        case when car.insurance_expiry < current_date then 'has expired'
          else 'expires soon' end,
      'Insurance ' ||
        case when car.insurance_expiry < current_date then 'expired on '
          else 'expires on ' end ||
        to_char(car.insurance_expiry, 'FMDD Mon YYYY') ||
        coalesce(' (' || car.insurance_provider || ')', '') ||
        '. Renew the policy and update the date on the car.'
    from public.cars as car
    where car.deleted_at is null
      and car.status <> 'inactive'
      and car.insurance_expiry <= warning_date

    union all

    select
      'cars.write',
      car.id,
      null,
      'car:' || car.id || ':service:' || coalesce(car.next_service_due_date, current_date),
      car.plate_number || ': service due',
      'The next service is due' ||
        coalesce(' on ' || to_char(car.next_service_due_date, 'FMDD Mon YYYY'), '') ||
        coalesce(' at ' || car.next_service_due_km::text || ' km (now '
          || car.odometer_km::text || ' km)', '') ||
        '. Book it in and record it under Maintenance.'
    from public.cars as car
    where car.deleted_at is null
      and car.status <> 'inactive'
      and (car.next_service_due_date <= current_date + 14 or car.service_due_by_km)

    union all

    -- One reminder per upcoming booking with a licence problem.
    select
      'bookings.write',
      null,
      customer.id,
      'booking:' || booking.id || ':licence:' || coalesce(customer.licence_expiry::text, 'missing'),
      customer.full_name || ': licence problem for ' || booking.booking_number,
      case
        when customer.licence_expiry is null then
          'No driver licence is recorded. Add it before pickup on '
        else
          'The driver licence expires on ' || to_char(customer.licence_expiry, 'FMDD Mon YYYY')
            || ', before the car is due back. Pickup is on '
      end || to_char(booking.pickup_at, 'FMDD Mon YYYY') || '.'
    from public.bookings as booking
    join public.users as customer on customer.id = booking.user_id
    where booking.status in ('pending', 'confirmed')
      and booking.pickup_at <= now() + make_interval(days => private.expiry_warning_days())
      and customer.deleted_at is null
      and (customer.licence_expiry is null or customer.licence_expiry < booking.return_at::date)
  ),
  inserted as (
    insert into public.admin_notifications (admin_id, kind, title, body, car_id, user_id, reminder_key)
    select admin.id, 'expiry_reminder', item.title, item.body, item.car_id, item.user_id, item.reminder_key
    from due_items as item
    join public.admins as admin
      on admin.status = 'active'
      and admin.deleted_at is null
      and private.admin_has_permission(admin.id, item.permission_key)
    on conflict (admin_id, reminder_key) where reminder_key is not null do nothing
    returning 1
  )
  select count(*)::int into sent_count from inserted;

  return sent_count;
end;
$$;

revoke all on function public.send_expiry_reminders() from public, anon;
grant execute on function public.send_expiry_reminders() to authenticated;
