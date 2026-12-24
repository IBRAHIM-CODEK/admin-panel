-- =====================================================================
-- Flexible pricing and traffic fines.
--
-- 1. pricing_rules: change the price per day by a percentage for
--      season       pickups between two dates (summer, school holidays)
--      weekend      pickups on a Friday or Saturday
--      long_rental  rentals of at least N days (only the biggest
--                   matching one counts, so "7+ days" and "28+ days"
--                   tiers work)
--    A rule can be limited to one car category and/or one pickup
--    branch. Rules are never deleted: turn them off.
-- 2. Bookings remember the car's own price (base_daily_rate) and which
--    rules changed it (pricing_note). private.price_booking() is
--    redefined to apply the rules.
-- 3. public.quote_booking(): the price the rules give, for the booking
--    form's live estimate.
-- 4. traffic_fines: fines and tolls that arrive for a car. The database
--    finds the booking (and customer) that had the car at that time.
--    charge_fine_to_customer() adds the fine plus the admin fee to that
--    booking's charges. Fines are never deleted: cancel instead.
--
-- Rental day boundaries use Sydney time, where the business is based.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. pricing_rules
-- ---------------------------------------------------------------------
create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null,
  -- +15 = 15% dearer, -10 = 10% cheaper.
  percent_change numeric(5, 2) not null,
  -- season only: the first and last pickup day it applies to.
  starts_on date,
  ends_on date,
  -- long_rental only: the fewest rental days it applies to.
  min_days integer,
  -- null = every category / every branch.
  category text,
  branch_id uuid references public.branches (id) on delete restrict,
  is_active boolean not null default true,
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pricing_rules_name_length check (char_length(name) between 2 and 80),
  constraint pricing_rules_kind_check check (kind in ('season', 'weekend', 'long_rental')),
  constraint pricing_rules_percent_range
    check (percent_change between -90 and 200 and percent_change <> 0),
  constraint pricing_rules_category_check check (category is null
    or category in ('economy', 'compact', 'midsize', 'suv', 'van', 'luxury')),
  constraint pricing_rules_season_dates check (
    kind <> 'season' or (starts_on is not null and ends_on is not null and ends_on >= starts_on)),
  constraint pricing_rules_long_rental_days check (
    kind <> 'long_rental' or (min_days is not null and min_days between 2 and 365)),
  -- Fields that don't belong to the kind stay empty, so nothing confusing
  -- is saved.
  constraint pricing_rules_fields_match_kind check (
    (kind = 'season' or (starts_on is null and ends_on is null))
    and (kind = 'long_rental' or min_days is null))
);

create index pricing_rules_active_kind_idx on public.pricing_rules (kind) where is_active;
create index pricing_rules_branch_id_idx on public.pricing_rules (branch_id);
create index pricing_rules_created_by_idx on public.pricing_rules (created_by);

create trigger pricing_rules_set_updated_at
before update on public.pricing_rules
for each row execute function private.set_updated_at();

create trigger pricing_rules_audit after insert or update or delete on public.pricing_rules
for each row execute function private.log_row_change();

create or replace function private.stamp_pricing_rule()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  return new;
end;
$$;

revoke all on function private.stamp_pricing_rule() from public;

create trigger pricing_rules_stamp
before insert on public.pricing_rules
for each row execute function private.stamp_pricing_rule();

alter table public.pricing_rules enable row level security;

create policy "Admins who see bookings or manage pricing can view pricing rules"
on public.pricing_rules for select
to authenticated
using ((select private.has_permission('bookings.read')) or (select private.has_permission('pricing.manage')));

create policy "Admins with pricing.manage can add pricing rules"
on public.pricing_rules for insert
to authenticated
with check ((select private.has_permission('pricing.manage')));

create policy "Admins with pricing.manage can change pricing rules"
on public.pricing_rules for update
to authenticated
using ((select private.has_permission('pricing.manage')))
with check ((select private.has_permission('pricing.manage')));

-- No delete: turn a rule off instead (old bookings name it in their
-- pricing note).
revoke all on public.pricing_rules from anon, authenticated;
grant select on public.pricing_rules to authenticated;
grant insert (name, kind, percent_change, starts_on, ends_on, min_days, category, branch_id, is_active)
  on public.pricing_rules to authenticated;
grant update (name, kind, percent_change, starts_on, ends_on, min_days, category, branch_id, is_active)
  on public.pricing_rules to authenticated;

-- "15" -> "+15%", "-12.50" -> "-12.5%"
create or replace function private.format_percent(percent numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when percent > 0 then '+' else '' end
    || rtrim(rtrim(percent::text, '0'), '.') || '%';
$$;

-- The price per day for a car, after the active rules. Also returns the
-- car's own price and a note naming the rules used ("Summer +15%,
-- Weekly -10%"), or null when no rule applied.
-- security definer: anyone who may book must get the same price, even
-- without access to the Cars page.
create or replace function private.apply_pricing_rules(
  target_car_id uuid,
  target_branch_id uuid,
  pickup timestamptz,
  days integer,
  out daily_rate numeric,
  out base_rate numeric,
  out note text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  car_category text;
  pickup_local timestamp := pickup at time zone 'Australia/Sydney';
  factor numeric := 1;
  notes text[] := '{}';
  rule public.pricing_rules%rowtype;
begin
  select car.daily_rate, car.category into base_rate, car_category
  from public.cars as car where car.id = target_car_id;

  -- Seasons and weekends: every matching rule counts.
  for rule in
    select * from public.pricing_rules as r
    where r.is_active
      and (r.category is null or r.category = car_category)
      and (r.branch_id is null or r.branch_id = target_branch_id)
      and (
        (r.kind = 'season' and pickup_local::date between r.starts_on and r.ends_on)
        or (r.kind = 'weekend' and extract(isodow from pickup_local) in (5, 6))
      )
    order by r.kind, r.name
  loop
    factor := factor * (1 + rule.percent_change / 100);
    notes := notes || (rule.name || ' ' || private.format_percent(rule.percent_change));
  end loop;

  -- Long rentals: only the biggest tier that matches.
  select * into rule from public.pricing_rules as r
  where r.is_active
    and r.kind = 'long_rental'
    and r.min_days <= days
    and (r.category is null or r.category = car_category)
    and (r.branch_id is null or r.branch_id = target_branch_id)
  order by r.min_days desc, r.percent_change
  limit 1;
  if found then
    factor := factor * (1 + rule.percent_change / 100);
    notes := notes || (rule.name || ' ' || private.format_percent(rule.percent_change));
  end if;

  daily_rate := round(greatest(base_rate * factor, 0), 2);
  note := nullif(array_to_string(notes, ', '), '');
end;
$$;

revoke all on function private.apply_pricing_rules(uuid, uuid, timestamptz, integer) from public;

-- ---------------------------------------------------------------------
-- 2. Bookings remember how their price was made
-- ---------------------------------------------------------------------
alter table public.bookings
  -- The car's own price per day when the booking was priced.
  add column base_daily_rate numeric(10, 2),
  -- Which pricing rules changed it, e.g. "Summer +15%". null = none.
  add column pricing_note text;

alter table public.bookings
  add constraint bookings_pricing_note_length
    check (pricing_note is null or char_length(pricing_note) <= 500);

-- Same as before (20261223190100), plus the pricing rules: when the
-- price per day comes from the car (a new booking, or the car or
-- dates changed), the rules are applied. A price per day an admin set
-- by hand is kept as it is.
create or replace function private.price_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  car_status text;
  pickup_branch_active boolean;
  return_branch_active boolean;
  rate_set_by_hand boolean;
  priced record;
begin
  select car.status into car_status
  from public.cars as car
  where car.id = new.car_id;

  if tg_op = 'INSERT' or new.car_id is distinct from old.car_id then
    if car_status = 'inactive' then
      raise exception 'This car is inactive and can''t be booked.';
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));

    select branch.is_active into pickup_branch_active
    from public.branches as branch where branch.id = new.pickup_branch_id;
    select branch.is_active into return_branch_active
    from public.branches as branch where branch.id = new.return_branch_id;
    if pickup_branch_active is not true or return_branch_active is not true then
      raise exception 'Pick an open branch for pickup and return.';
    end if;
  end if;

  -- Every started day counts: 25 hours is 2 days.
  new.rental_days := greatest(1, ceil(extract(epoch from (new.return_at - new.pickup_at)) / 86400))::int;

  if tg_op = 'INSERT' then
    rate_set_by_hand := new.daily_rate is not null;
  else
    rate_set_by_hand := new.daily_rate is distinct from old.daily_rate;
  end if;

  if rate_set_by_hand then
    new.pricing_note := 'Price per day set by hand';
  elsif tg_op = 'INSERT'
    or new.car_id is distinct from old.car_id
    or new.pickup_at is distinct from old.pickup_at
    or new.return_at is distinct from old.return_at
    or new.pickup_branch_id is distinct from old.pickup_branch_id then
    -- Not a hand-set price that is being kept as it is.
    if tg_op = 'INSERT' or old.pricing_note is distinct from 'Price per day set by hand'
      or new.car_id is distinct from old.car_id then
      select * into priced
      from private.apply_pricing_rules(new.car_id, new.pickup_branch_id, new.pickup_at, new.rental_days);
      new.daily_rate := priced.daily_rate;
      new.base_daily_rate := priced.base_rate;
      new.pricing_note := priced.note;
    end if;
  end if;

  new.total_amount := new.daily_rate * new.rental_days - new.discount_amount;

  if new.total_amount < 0 then
    raise exception 'The discount can''t be more than the rental price.';
  end if;

  return new;
end;
$$;

revoke all on function private.price_booking() from public;

drop trigger bookings_price on public.bookings;
create trigger bookings_price
before insert or update of car_id, pickup_at, return_at, pickup_branch_id, daily_rate, discount_amount
on public.bookings
for each row execute function private.price_booking();

-- ---------------------------------------------------------------------
-- 3. quote_booking(): the price before the booking is saved
-- ---------------------------------------------------------------------
create or replace function public.quote_booking(
  target_car_id uuid,
  target_branch_id uuid,
  pickup timestamptz,
  return_by timestamptz
)
returns table (daily_rate numeric, base_daily_rate numeric, rental_days integer, pricing_note text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer;
  priced record;
begin
  if not private.has_permission('bookings.read') then
    raise exception 'You can''t see bookings.' using errcode = '42501';
  end if;
  if return_by <= pickup then
    raise exception 'The return must be after the pickup.';
  end if;

  days := greatest(1, ceil(extract(epoch from (return_by - pickup)) / 86400))::int;
  select * into priced from private.apply_pricing_rules(target_car_id, target_branch_id, pickup, days);
  return query select priced.daily_rate, priced.base_rate, days, priced.note;
end;
$$;

revoke all on function public.quote_booking(uuid, uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.quote_booking(uuid, uuid, timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------
-- 4. traffic_fines
-- ---------------------------------------------------------------------
create table public.traffic_fines (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete restrict,
  -- Found by the database: the rental that had the car at offence_at.
  booking_id uuid references public.bookings (id) on delete restrict,
  user_id uuid references public.users (id) on delete restrict,
  offence_at timestamptz not null,
  offence_type text not null,
  -- Who sent it, e.g. "Transport for NSW".
  issuer text not null,
  notice_number text not null,
  amount numeric(10, 2) not null,
  -- Pay or nominate the driver by this day.
  due_date date,
  --  received          just arrived
  --  nominated         sent on to the driver (they pay the issuer)
  --  charged           added to the booking's charges
  --  paid_by_business  the business paid it (no customer to charge)
  --  disputed          being challenged with the issuer
  --  cancelled         withdrawn by the issuer, or entered by mistake
  status text not null default 'received',
  -- The booking charge made by charge_fine_to_customer().
  charge_id uuid references public.booking_charges (id) on delete restrict,
  notes text,
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint traffic_fines_offence_type_check check (offence_type in
    ('speeding', 'red_light', 'parking', 'toll', 'mobile_phone', 'other')),
  constraint traffic_fines_issuer_length check (char_length(issuer) between 2 and 120),
  constraint traffic_fines_notice_number_length check (char_length(notice_number) between 1 and 60),
  constraint traffic_fines_amount_range check (amount > 0 and amount <= 100000),
  constraint traffic_fines_status_check check (status in
    ('received', 'nominated', 'charged', 'paid_by_business', 'disputed', 'cancelled')),
  constraint traffic_fines_notes_length check (notes is null or char_length(notes) <= 1000),
  constraint traffic_fines_charged_has_charge check (status <> 'charged' or charge_id is not null)
);

-- The same notice can't be entered twice.
create unique index traffic_fines_notice_key on public.traffic_fines (lower(issuer), notice_number);
create index traffic_fines_car_id_idx on public.traffic_fines (car_id);
create index traffic_fines_booking_id_idx on public.traffic_fines (booking_id);
create index traffic_fines_user_id_idx on public.traffic_fines (user_id);
create index traffic_fines_charge_id_idx on public.traffic_fines (charge_id);
create index traffic_fines_created_by_idx on public.traffic_fines (created_by);
create index traffic_fines_status_due_idx on public.traffic_fines (status, due_date);
create index traffic_fines_offence_at_idx on public.traffic_fines (offence_at desc);

create trigger traffic_fines_set_updated_at
before update on public.traffic_fines
for each row execute function private.set_updated_at();

create trigger traffic_fines_audit after insert or update or delete on public.traffic_fines
for each row execute function private.log_row_change();

-- Find who had the car, stamp who entered it, and keep "charged" for
-- charge_fine_to_customer().
create or replace function private.match_traffic_fine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  end if;

  if tg_op = 'INSERT' or new.car_id is distinct from old.car_id
    or new.offence_at is distinct from old.offence_at then
    if tg_op = 'UPDATE' and old.status = 'charged' then
      raise exception 'This fine is already charged to a customer, so its car and time can''t change.';
    end if;

    select booking.id, booking.user_id into new.booking_id, new.user_id
    from public.bookings as booking
    where booking.car_id = new.car_id
      and booking.status in ('active', 'completed')
      and new.offence_at >= coalesce(booking.picked_up_at, booking.pickup_at)
      and new.offence_at <= coalesce(booking.returned_at, now())
    order by booking.pickup_at desc
    limit 1;

    if not found then
      new.booking_id := null;
      new.user_id := null;
    end if;
  end if;

  if new.status = 'charged' and (tg_op = 'INSERT' or old.status <> 'charged')
    and current_setting('flux.fine_charge', true) is distinct from 'on' then
    raise exception 'Use "Charge to customer" so the fine is added to the booking.';
  end if;
  if tg_op = 'UPDATE' and old.status = 'charged' and new.status <> 'charged' then
    raise exception 'This fine is charged to the customer. Waive the charge on the booking instead.';
  end if;

  return new;
end;
$$;

revoke all on function private.match_traffic_fine() from public;

create trigger traffic_fines_match
before insert or update on public.traffic_fines
for each row execute function private.match_traffic_fine();

alter table public.traffic_fines enable row level security;

create policy "Admins with fines.read can view fines"
on public.traffic_fines for select
to authenticated
using ((select private.has_permission('fines.read')));

create policy "Admins with fines.write can add fines"
on public.traffic_fines for insert
to authenticated
with check ((select private.has_permission('fines.write')));

create policy "Admins with fines.write can update fines"
on public.traffic_fines for update
to authenticated
using ((select private.has_permission('fines.write')))
with check ((select private.has_permission('fines.write')));

-- No delete: cancel a fine instead.
revoke all on public.traffic_fines from anon, authenticated;
grant select on public.traffic_fines to authenticated;
grant insert (car_id, offence_at, offence_type, issuer, notice_number, amount, due_date, notes)
  on public.traffic_fines to authenticated;
grant update (car_id, offence_at, offence_type, issuer, notice_number, amount, due_date, status, notes)
  on public.traffic_fines to authenticated;

-- Add the fine plus the admin fee to the booking's charges.
create or replace function public.charge_fine_to_customer(fine_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fine public.traffic_fines%rowtype;
  admin_fee numeric;
  new_charge_id uuid;
begin
  if not private.has_permission('fines.write') or not private.has_permission('bookings.write') then
    raise exception 'You need fines and bookings access to charge a fine.' using errcode = '42501';
  end if;

  select * into fine from public.traffic_fines where id = fine_id for update;
  if not found then
    raise exception 'Fine not found.';
  end if;
  if fine.status not in ('received', 'disputed') then
    raise exception 'Only a received or disputed fine can be charged (this one is %).', replace(fine.status, '_', ' ');
  end if;
  if fine.booking_id is null then
    raise exception 'No rental had this car at that time, so there is no customer to charge.';
  end if;

  select settings.fine_admin_fee into admin_fee from public.rental_settings as settings;

  insert into public.booking_charges (booking_id, kind, description, amount)
  values (fine.booking_id,
    case when fine.offence_type = 'toll' then 'toll' else 'traffic_fine' end,
    left(fine.issuer || ' notice ' || fine.notice_number || ', '
      || replace(fine.offence_type, '_', ' ') || ' on '
      || to_char(fine.offence_at at time zone 'Australia/Sydney', 'FMDD Mon YYYY HH24:MI') || ' Sydney time'
      || case when admin_fee > 0 then ' (incl. admin fee)' else '' end, 300),
    fine.amount + admin_fee)
  returning id into new_charge_id;

  perform set_config('flux.fine_charge', 'on', true);
  update public.traffic_fines set status = 'charged', charge_id = new_charge_id where id = fine_id;
  perform set_config('flux.fine_charge', 'off', true);

  return new_charge_id;
end;
$$;

revoke all on function public.charge_fine_to_customer(uuid) from public, anon;
grant execute on function public.charge_fine_to_customer(uuid) to authenticated;
