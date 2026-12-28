-- =====================================================================
-- Flux in any country
--
-- Until now the system assumed Australia: Sydney time, Australian
-- dollars, GST, ABNs, Australian states and kilometres. Those are now
-- settings of the business (table rental_settings, changed on the
-- Pricing page):
--
-- 1. rental_settings gets the country, currency, time zone, distance
--    unit, first month of the financial year, the name of the tax and
--    of the tax number, and the laws and regulators the website's legal
--    pages name. gst_rate becomes tax_rate and business_abn becomes
--    business_tax_number. The settings row keeps Australian values, so
--    nothing changes until someone changes them.
-- 2. Helpers the other functions use: private.business_time_zone(),
--    business_today(), business_day_start(), local_time_text(),
--    round_money() and format_money().
-- 3. Rules that only fitted Australia are loosened: states, VINs
--    (imported cars can have shorter chassis numbers), licence numbers,
--    and money limits (a day's hire is 500,000 in some currencies).
-- 4. Invoices also keep the currency and tax names they were issued with.
-- 5. site_region() tells the website the country, currency and so on.
-- 6. Every function that named Sydney, GST, ABN, $ or km is created
--    again with the settings instead. Apart from that they are unchanged.
--
-- Prices include the tax: tax = total x rate / (100 + rate).
--
-- Changing the currency or distance unit does not convert the amounts
-- and odometer readings already saved: they are simply read in the new
-- unit. Issued invoices keep their own currency.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------
alter table public.rental_settings rename column gst_rate to tax_rate;
alter table public.rental_settings rename column business_abn to business_tax_number;
alter table public.rental_settings rename constraint rental_settings_gst_rate_range to rental_settings_tax_rate_range;
alter table public.rental_settings drop constraint rental_settings_business_abn_valid;

-- The defaults only fill in the existing row; they are dropped below.
alter table public.rental_settings
  -- ISO 3166 country code. Also decides how numbers are written.
  add column country_code text not null default 'AU',
  -- ISO 4217 currency code. Every amount in the database is in it.
  add column currency_code text not null default 'AUD',
  -- IANA time zone. Opening hours, "today" and report days use it.
  add column time_zone text not null default 'Australia/Sydney',
  -- 'km' or 'mi'. The unit of every odometer reading and distance,
  -- including the columns whose names end in _km.
  add column distance_unit text not null default 'km',
  -- 1 = January ... 12 = December.
  add column financial_year_start_month integer not null default 7,
  -- What the tax is called: GST, VAT, Sales tax...
  add column tax_name text not null default 'GST',
  -- What the business's tax number is called: ABN, VAT number, NTN...
  add column tax_number_label text not null default 'ABN',
  -- For the website's legal pages. Left out of the pages when null.
  add column privacy_law_name text default 'Privacy Act 1988 (Cth)',
  add column privacy_regulator_name text default 'Office of the Australian Information Commissioner',
  add column privacy_regulator_url text default 'https://www.oaic.gov.au',
  add column consumer_law_name text default 'Australian Consumer Law',
  add column consumer_regulator_name text default 'Australian Competition and Consumer Commission',
  add column consumer_regulator_url text default 'https://www.accc.gov.au';

alter table public.rental_settings
  alter column country_code drop default,
  alter column currency_code drop default,
  alter column time_zone drop default,
  alter column distance_unit drop default,
  alter column financial_year_start_month drop default,
  alter column tax_rate drop default,
  alter column tax_name drop default,
  alter column tax_number_label drop default,
  alter column privacy_law_name drop default,
  alter column privacy_regulator_name drop default,
  alter column privacy_regulator_url drop default,
  alter column consumer_law_name drop default,
  alter column consumer_regulator_name drop default,
  alter column consumer_regulator_url drop default;

alter table public.rental_settings
  drop constraint rental_settings_tax_rate_range,
  add constraint rental_settings_tax_rate_range check (tax_rate between 0 and 50),
  add constraint rental_settings_country_code_format check (country_code ~ '^[A-Z]{2}$'),
  add constraint rental_settings_currency_code_format check (currency_code ~ '^[A-Z]{3}$'),
  add constraint rental_settings_distance_unit_check check (distance_unit in ('km', 'mi')),
  add constraint rental_settings_financial_year_month_range check (financial_year_start_month between 1 and 12),
  add constraint rental_settings_tax_name_length check (char_length(tax_name) between 2 and 30),
  add constraint rental_settings_tax_number_label_length check (char_length(tax_number_label) between 2 and 40),
  add constraint rental_settings_business_tax_number_format
    check (business_tax_number is null or business_tax_number ~ '^[A-Za-z0-9][A-Za-z0-9 ./-]{1,38}[A-Za-z0-9]$'),
  add constraint rental_settings_law_names_length check (
    char_length(privacy_law_name) between 2 and 150
    and char_length(privacy_regulator_name) between 2 and 150
    and char_length(consumer_law_name) between 2 and 150
    and char_length(consumer_regulator_name) between 2 and 150),
  add constraint rental_settings_regulator_urls_format check (
    privacy_regulator_url ~ '^https://[^\s]+$'
    and consumer_regulator_url ~ '^https://[^\s]+$'
    and char_length(privacy_regulator_url) <= 300
    and char_length(consumer_regulator_url) <= 300);

grant update (country_code, currency_code, time_zone, distance_unit, financial_year_start_month,
  tax_name, tax_number_label, privacy_law_name, privacy_regulator_name, privacy_regulator_url,
  consumer_law_name, consumer_regulator_name, consumer_regulator_url)
  on public.rental_settings to authenticated;

-- Same as before (20261225000200), plus a check that the time zone is
-- real: a wrong one would break every page that shows a time.
create or replace function private.stamp_rental_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  if new.time_zone is distinct from old.time_zone and not exists (
    select 1 from pg_catalog.pg_timezone_names as zone
    where zone.name = new.time_zone
      and (zone.name = 'UTC' or zone.name ~ '^[A-Z][A-Za-z]+/')
  ) then
    raise exception '"%" isn''t a time zone. Pick one from the list, like Europe/London.', new.time_zone;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_rental_settings() from public;

-- ---------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------
-- The business's time zone. Security definer: the views below run with
-- the caller's rights, and only active admins may read the settings.
create or replace function private.business_time_zone()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select settings.time_zone from public.rental_settings as settings;
$$;

-- Today's date at the business.
create or replace function private.business_today()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone private.business_time_zone())::date;
$$;

-- The first moment of a day at the business, e.g. in Sydney
-- 2026-12-01 -> 2026-11-30 13:00 UTC.
create or replace function private.business_day_start(day date)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select (day::timestamp) at time zone private.business_time_zone();
$$;

-- Text like "3 Jan 10:00" in the business's time.
create or replace function private.local_time_text(at_time timestamptz)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select to_char(at_time at time zone private.business_time_zone(), 'FMDD Mon HH24:MI');
$$;

-- An amount rounded to what can be paid: whole yen, but cents for most
-- currencies. The list is the ISO 4217 currencies without decimals.
-- (Currencies with three decimals, like KWD, are kept to two.)
create or replace function private.round_money(amount numeric)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(amount, case when settings.currency_code in (
    'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF',
    'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF') then 0 else 2 end)
  from public.rental_settings as settings;
$$;

-- "EUR 1,250.00" for messages and invoice lines. The code is used, not
-- a symbol, because $ means a different currency in different countries.
create or replace function private.format_money(amount numeric)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select settings.currency_code || ' ' || case
    when scale(private.round_money(1.11)) = 0 then to_char(private.round_money(amount), 'FM999,999,999,990')
    else to_char(amount, 'FM999,999,999,990.00') end
  from public.rental_settings as settings;
$$;

revoke all on function private.business_time_zone() from public;
revoke all on function private.business_today() from public;
revoke all on function private.business_day_start(date) from public;
revoke all on function private.local_time_text(timestamptz) from public;
revoke all on function private.round_money(numeric) from public;
revoke all on function private.format_money(numeric) from public;
-- The dashboard views call these as the signed-in admin.
grant execute on function private.business_time_zone() to authenticated;
grant execute on function private.business_today() to authenticated;
grant execute on function private.business_day_start(date) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Rules that only fitted Australia
-- ---------------------------------------------------------------------
-- The state, province or region: free text, as every country has its own.
alter table public.cars
  drop constraint cars_registration_state_check,
  add constraint cars_registration_state_length
    check (registration_state is null or char_length(registration_state) between 2 and 60),
  drop constraint cars_vin_format,
  add constraint cars_vin_format check (vin is null or vin ~ '^[A-Z0-9-]{5,20}$');

alter table public.users
  drop constraint users_licence_state_check,
  add constraint users_licence_state_length
    check (licence_state is null or char_length(licence_state) between 2 and 60),
  drop constraint users_licence_number_length,
  add constraint users_licence_number_length
    check (licence_number is null or char_length(licence_number) between 3 and 30);

-- Bigger amounts. The revenue view reads payments.amount, so it has to
-- go first; it is created again just below.
drop view public.dashboard_daily_revenue;

alter table public.cars
  alter column daily_rate type numeric(14, 2),
  alter column insurance_excess type numeric(14, 2),
  drop constraint cars_daily_rate_range,
  drop constraint cars_insurance_excess_range,
  add constraint cars_daily_rate_range check (daily_rate between 0 and 1000000000),
  add constraint cars_insurance_excess_range
    check (insurance_excess is null or insurance_excess between 0 and 1000000000);

-- The price trigger watches two of these columns, so it is dropped first
-- and created again just as it was.
drop trigger bookings_price on public.bookings;

alter table public.bookings
  alter column daily_rate type numeric(14, 2),
  alter column base_daily_rate type numeric(14, 2),
  alter column discount_amount type numeric(14, 2),
  alter column total_amount type numeric(14, 2),
  alter column deposit_amount type numeric(14, 2),
  drop constraint bookings_daily_rate_range,
  drop constraint bookings_deposit_range,
  add constraint bookings_daily_rate_range check (daily_rate between 0 and 1000000000),
  add constraint bookings_deposit_range check (deposit_amount between 0 and 1000000000);

create trigger bookings_price
before insert or update of car_id, pickup_at, return_at, pickup_branch_id, daily_rate, discount_amount
on public.bookings
for each row execute function private.price_booking();

alter table public.payments
  alter column amount type numeric(14, 2),
  drop constraint payments_amount_range,
  add constraint payments_amount_range check (amount > 0 and amount <= 100000000000);

alter table public.booking_charges
  alter column amount type numeric(14, 2),
  drop constraint booking_charges_amount_range,
  add constraint booking_charges_amount_range check (amount > 0 and amount <= 1000000000);

alter table public.traffic_fines
  alter column amount type numeric(14, 2),
  drop constraint traffic_fines_amount_range,
  add constraint traffic_fines_amount_range check (amount > 0 and amount <= 1000000000);

alter table public.maintenance_records
  alter column cost type numeric(14, 2),
  drop constraint maintenance_cost_range,
  add constraint maintenance_cost_range check (cost is null or cost between 0 and 1000000000);

alter table public.branches
  alter column one_way_fee type numeric(14, 2),
  drop constraint branches_one_way_fee_range,
  add constraint branches_one_way_fee_range check (one_way_fee between 0 and 1000000000);

alter table public.rental_settings
  alter column refuel_fee_per_percent type numeric(14, 2),
  alter column cleaning_fee type numeric(14, 2),
  alter column extra_km_fee type numeric(14, 2),
  alter column fine_admin_fee type numeric(14, 2),
  drop constraint rental_settings_refuel_fee_range,
  drop constraint rental_settings_cleaning_fee_range,
  drop constraint rental_settings_extra_km_fee_range,
  drop constraint rental_settings_fine_fee_range,
  add constraint rental_settings_refuel_fee_range check (refuel_fee_per_percent between 0 and 1000000000),
  add constraint rental_settings_cleaning_fee_range check (cleaning_fee between 0 and 1000000000),
  add constraint rental_settings_extra_km_fee_range check (extra_km_fee between 0 and 1000000000),
  add constraint rental_settings_fine_fee_range check (fine_admin_fee between 0 and 1000000000);

-- The Home charts count days at the business, not in UTC.
create view public.dashboard_daily_revenue
with (security_invoker = true)
as
select
  calendar.day,
  coalesce(sum(
    case when payment.kind = 'refund' then -payment.amount else payment.amount end
  ), 0)::numeric(16, 2) as total
from (select private.business_today() - days_ago as day from generate_series(0, 29) as days_ago) as calendar
left join public.payments as payment
  on payment.status = 'paid'
  and payment.method <> 'deposit'
  and payment.paid_at >= private.business_day_start(calendar.day)
  and payment.paid_at < private.business_day_start(calendar.day + 1)
group by calendar.day
order by calendar.day;

create or replace view public.dashboard_daily_signups
with (security_invoker = true)
as
select
  calendar.day,
  count(app_user.id)::int as total
from (select private.business_today() - days_ago as day from generate_series(0, 29) as days_ago) as calendar
left join public.users as app_user
  on app_user.created_at >= private.business_day_start(calendar.day)
  and app_user.created_at < private.business_day_start(calendar.day + 1)
  and app_user.deleted_at is null
group by calendar.day
order by calendar.day;

create or replace view public.dashboard_daily_complaints
with (security_invoker = true)
as
select
  calendar.day,
  count(complaint.id)::int as total
from (select private.business_today() - days_ago as day from generate_series(0, 29) as days_ago) as calendar
left join public.complaints as complaint
  on complaint.created_at >= private.business_day_start(calendar.day)
  and complaint.created_at < private.business_day_start(calendar.day + 1)
  and complaint.deleted_at is null
group by calendar.day
order by calendar.day;

revoke all on public.dashboard_daily_revenue from anon, authenticated;
grant select on public.dashboard_daily_revenue to authenticated;

-- ---------------------------------------------------------------------
-- 4. Invoices
-- ---------------------------------------------------------------------
alter table public.invoices rename column business_abn to business_tax_number;
alter table public.invoices rename column gst_rate to tax_rate;
alter table public.invoices rename column gst_amount to tax_amount;

-- The defaults only fill in the invoices issued so far; dropped below.
alter table public.invoices
  add column currency_code text not null default 'AUD',
  add column tax_name text not null default 'GST',
  add column tax_number_label text not null default 'ABN',
  -- A business that charges no tax may not have a tax number.
  alter column business_tax_number drop not null,
  alter column total type numeric(16, 2),
  alter column tax_amount type numeric(16, 2),
  alter column amount_paid type numeric(16, 2);
alter table public.invoices
  alter column currency_code drop default,
  alter column tax_name drop default,
  alter column tax_number_label drop default;

-- ---------------------------------------------------------------------
-- 5. The website's region. Public: it is needed to show any price or
-- time, before anyone signs in.
-- ---------------------------------------------------------------------
create or replace function public.site_region()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'country_code', settings.country_code,
    'currency_code', settings.currency_code,
    'time_zone', settings.time_zone,
    'distance_unit', settings.distance_unit,
    'tax_name', settings.tax_name,
    'tax_rate', settings.tax_rate,
    'tax_number_label', settings.tax_number_label,
    -- Typical prices per day, for the "Up to ... a day" choices in the
    -- car search. Fixed steps would only fit one currency.
    'daily_rate_levels', coalesce((
      select to_jsonb(percentile_disc(array[0.25, 0.5, 0.75, 0.9]) within group (order by car.daily_rate))
      from public.cars as car
      where private.car_is_on_website(car.id)
    ), '[]'::jsonb)
  )
  from public.rental_settings as settings;
$$;

revoke all on function public.site_region() from public;
grant execute on function public.site_region() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. The functions that named Sydney, GST, ABN, $ or km
-- ---------------------------------------------------------------------
-- Season and weekend days in the business's time; rounded to the currency.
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
  pickup_local timestamp := pickup at time zone private.business_time_zone();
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

  daily_rate := private.round_money(greatest(base_rate * factor, 0));
  note := nullif(array_to_string(notes, ', '), '');
end;
$$;

-- Opening hours in the business's time.
create or replace function private.branch_hours_problem(target_branch_id uuid, at_time timestamptz, is_return boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  branch_row public.branches%rowtype;
  local_time timestamp := at_time at time zone private.business_time_zone();
  day_row public.branch_hours%rowtype;
  day_name text := trim(to_char(at_time at time zone private.business_time_zone(), 'Day'));
begin
  select * into branch_row from public.branches where id = target_branch_id;
  if not found then
    return null;
  end if;
  if is_return and branch_row.after_hours_return then
    return null;
  end if;
  if not exists (select 1 from public.branch_hours where branch_id = target_branch_id) then
    return null;
  end if;

  select * into day_row from public.branch_hours
  where branch_id = target_branch_id and weekday = extract(isodow from local_time);
  if not found or day_row.opens_at is null then
    return branch_row.name || ' is closed on ' || day_name || 's.';
  end if;
  if local_time::time < day_row.opens_at or local_time::time > day_row.closes_at then
    return branch_row.name || ' is open ' || to_char(day_row.opens_at, 'HH24:MI') || '–'
      || to_char(day_row.closes_at, 'HH24:MI') || ' on ' || day_name || 's.';
  end if;
  return null;
end;
$$;

-- Amounts in the business's currency.
create or replace function private.check_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  original public.payments%rowtype;
  already_refunded numeric;
  held numeric;
begin
  -- One payment at a time per booking, so two admins can't both refund
  -- or use the same money.
  perform 1 from public.bookings where id = new.booking_id for update;

  if new.kind = 'refund' then
    if new.refund_of is null then
      raise exception 'Pick the payment this refund is for.';
    end if;
    select * into original from public.payments where id = new.refund_of;
    if not found or original.booking_id <> new.booking_id then
      raise exception 'That payment isn''t on this booking.';
    end if;
    if original.kind = 'refund' then
      raise exception 'A refund can''t be refunded.';
    end if;
    if original.status <> 'paid' then
      raise exception 'Only a paid payment can be refunded.';
    end if;
    if original.method = 'deposit' then
      raise exception 'This was paid from the deposit. Give the deposit back instead.';
    end if;
    if new.method = 'deposit' then
      raise exception 'A refund goes back by card, cash or bank transfer.';
    end if;

    select coalesce(sum(amount), 0) into already_refunded
    from public.payments
    where refund_of = new.refund_of and status in ('paid', 'pending');

    if original.kind = 'deposit' then
      -- Only the part of the deposit that wasn't used can go back.
      held := private.deposit_held(new.booking_id);
      if new.amount > held then
        raise exception 'Only % of the deposit is still held.', private.format_money(held);
      end if;
    end if;
    if new.amount > original.amount - already_refunded then
      raise exception 'Only % of this payment is left to refund.',
        private.format_money(original.amount - already_refunded);
    end if;
  end if;

  if new.method = 'deposit' then
    held := private.deposit_held(new.booking_id);
    if new.amount > held then
      raise exception 'Only % of the deposit is held, so this can''t be paid from it.',
        private.format_money(held);
    end if;
  end if;

  return new;
end;
$$;

-- Dates at the business.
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
  if customer.licence_expiry < (due_back at time zone private.business_time_zone())::date then
    return 'The customer''s driver licence expires on ' || to_char(customer.licence_expiry, 'FMDD Mon YYYY')
      || ', before the car is due back.';
  end if;
  if customer.date_of_birth is null then
    return 'Add the customer''s date of birth on their page first (to check their age).';
  end if;
  if customer.date_of_birth > (private.business_today() - make_interval(years => minimum_age))::date then
    return 'The customer is younger than ' || minimum_age || ', the minimum age to rent.';
  end if;
  if customer.status <> 'active' then
    return 'The customer''s account is ' || customer.status || '.';
  end if;
  return null;
end;
$$;

-- The time of the offence in the business's time.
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
      || to_char(fine.offence_at at time zone private.business_time_zone(), 'FMDD Mon YYYY HH24:MI')
      || case when admin_fee > 0 then ' (incl. admin fee)' else '' end, 300),
    fine.amount + admin_fee)
  returning id into new_charge_id;

  perform set_config('flux.fine_charge', 'on', true);
  update public.traffic_fines set status = 'charged', charge_id = new_charge_id where id = fine_id;
  perform set_config('flux.fine_charge', 'off', true);

  return new_charge_id;
end;
$$;

-- The tax, tax number and currency from the settings. A tax number is only
-- needed when tax is charged.
create or replace function public.issue_invoice(target_booking_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking record;
  settings public.rental_settings%rowtype;
  invoice_lines jsonb := '[]'::jsonb;
  invoice_total numeric := 0;
  paid numeric;
  charge record;
  new_invoice_id uuid;
begin
  if not private.has_permission('payments.write') then
    raise exception 'You can''t issue invoices.' using errcode = '42501';
  end if;

  select b.*, customer.full_name as customer_name, customer.email as customer_email,
    car.make, car.model, car.plate_number
  into booking
  from public.bookings as b
  join public.users as customer on customer.id = b.user_id
  join public.cars as car on car.id = b.car_id
  where b.id = target_booking_id
  for update of b;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if booking.status not in ('confirmed', 'active', 'completed') then
    raise exception 'Only a confirmed, active or completed booking can be invoiced.';
  end if;
  if exists (select 1 from public.invoices where booking_id = target_booking_id and status = 'issued') then
    raise exception 'This booking already has an invoice. Void it first to issue a new one.';
  end if;

  select * into settings from public.rental_settings;
  if settings.tax_rate > 0 and settings.business_tax_number is null then
    raise exception 'Add the business''s % on the Pricing page first. A tax invoice must show it.', settings.tax_number_label;
  end if;

  -- The rental
  invoice_lines := invoice_lines || jsonb_build_object(
    'description', 'Car hire: ' || booking.make || ' ' || booking.model || ' (' || booking.plate_number || '), '
      || booking.rental_days || case when booking.rental_days = 1 then ' day' else ' days' end
      || ' × ' || private.format_money(booking.daily_rate),
    'amount', booking.daily_rate * booking.rental_days);
  invoice_total := booking.daily_rate * booking.rental_days;

  if booking.discount_amount > 0 then
    invoice_lines := invoice_lines || jsonb_build_object('description', 'Discount', 'amount', -booking.discount_amount);
    invoice_total := invoice_total - booking.discount_amount;
  end if;

  -- Extra charges that aren't waived
  for charge in
    select description, amount from public.booking_charges
    where booking_id = target_booking_id and waived_at is null
    order by created_at
  loop
    invoice_lines := invoice_lines || jsonb_build_object('description', charge.description, 'amount', charge.amount);
    invoice_total := invoice_total + charge.amount;
  end loop;

  -- Rental and charge payments, minus their refunds. Deposits aren't
  -- income until used, so only money paid from the deposit counts.
  select coalesce(sum(case
      when payment.kind in ('rental', 'extra_charge') then payment.amount
      when payment.kind = 'refund' and original.kind in ('rental', 'extra_charge') then -payment.amount
      else 0 end), 0)
  into paid
  from public.payments as payment
  left join public.payments as original on original.id = payment.refund_of
  where payment.booking_id = target_booking_id and payment.status = 'paid';

  insert into public.invoices (booking_id, issued_by, business_name, business_tax_number, business_address,
    customer_name, customer_email, lines, total, tax_rate, tax_amount, amount_paid,
    currency_code, tax_name, tax_number_label)
  values (target_booking_id,
    (select admin.id from public.admins as admin where admin.id = (select auth.uid())),
    settings.business_name, settings.business_tax_number, settings.business_address,
    booking.customer_name, booking.customer_email, invoice_lines, invoice_total, settings.tax_rate,
    private.round_money(invoice_total * settings.tax_rate / (100 + settings.tax_rate)), paid,
    settings.currency_code, settings.tax_name, settings.tax_number_label)
  returning id into new_invoice_id;

  return new_invoice_id;
end;
$$;

-- Distances in the business's unit, and amounts rounded to the currency.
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
    raise exception 'The car left with % %, so the reading can''t be lower.', booking.odometer_out,
      (select unit_settings.distance_unit from public.rental_settings as unit_settings);
  end if;
  if damage_amount is not null and (damage_amount < 0 or damage_amount > 1000000000) then
    raise exception 'The damage amount must be between 0 and 1,000,000,000.';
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

  -- Fuel or battery missing compared with the handover. (A fee that
  -- rounds to 0, possible in yen, isn't charged: a charge can't be 0.)
  if handover.id is not null then
    missing_percent := handover.fuel_percent - take_back_car.fuel_percent;
    if missing_percent > 0 and private.round_money(missing_percent * settings.refuel_fee_per_percent) > 0 then
      insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
      values (target_booking_id, 'fuel',
        'Fuel / charge returned at ' || take_back_car.fuel_percent || '% (left at '
          || handover.fuel_percent || '%)',
        private.round_money(missing_percent * settings.refuel_fee_per_percent), true);
      charge_count := charge_count + 1;
    end if;
  end if;

  -- Distance over the allowance.
  if settings.daily_km_allowance > 0 and booking.odometer_out is not null then
    driven_km := take_back_car.odometer_km - booking.odometer_out;
    free_km := settings.daily_km_allowance * booking.rental_days;
    if driven_km > free_km and private.round_money((driven_km - free_km) * settings.extra_km_fee) > 0 then
      insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
      values (target_booking_id, 'extra_km',
        (driven_km - free_km) || ' ' || settings.distance_unit || ' over the ' || free_km || ' ' || settings.distance_unit || ' allowance',
        private.round_money((driven_km - free_km) * settings.extra_km_fee), true);
      charge_count := charge_count + 1;
    end if;
  end if;

  -- Cleaning.
  if take_back_car.cleanliness = 'dirty' and private.round_money(settings.cleaning_fee) > 0 then
    insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
    values (target_booking_id, 'cleaning', 'Car returned dirty', private.round_money(settings.cleaning_fee), true);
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

-- Dates at the business, and its distance unit.
create or replace function public.send_expiry_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent_count integer;
  today date := private.business_today();
  zone text := private.business_time_zone();
  unit text := (select settings.distance_unit from public.rental_settings as settings);
  warning_date date := today + private.expiry_warning_days();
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
      null::uuid as staff_id,
      'car:' || car.id || ':registration:' || car.registration_expiry as reminder_key,
      car.plate_number || ': registration ' ||
        case when car.registration_expiry < today then 'has expired'
          else 'expires soon' end as title,
      'Registration ' ||
        case when car.registration_expiry < today then 'expired on '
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
      null,
      'car:' || car.id || ':insurance:' || car.insurance_expiry,
      car.plate_number || ': insurance ' ||
        case when car.insurance_expiry < today then 'has expired'
          else 'expires soon' end,
      'Insurance ' ||
        case when car.insurance_expiry < today then 'expired on '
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
      null,
      'car:' || car.id || ':service:' || coalesce(car.next_service_due_date, today),
      car.plate_number || ': service due',
      'The next service is due' ||
        coalesce(' on ' || to_char(car.next_service_due_date, 'FMDD Mon YYYY'), '') ||
        coalesce(' at ' || car.next_service_due_km::text || ' ' || unit || ' (now '
          || car.odometer_km::text || ' ' || unit || ')', '') ||
        '. Book it in and record it under Maintenance.'
    from public.cars as car
    where car.deleted_at is null
      and car.status <> 'inactive'
      and (car.next_service_due_date <= today + 14 or car.service_due_by_km)

    union all

    -- One reminder per upcoming booking with a licence problem.
    select
      'bookings.write',
      null,
      customer.id,
      null,
      'booking:' || booking.id || ':licence:' || coalesce(customer.licence_expiry::text, 'missing'),
      customer.full_name || ': licence problem for ' || booking.booking_number,
      case
        when customer.licence_expiry is null then
          'No driver licence is recorded. Add it before pickup on '
        else
          'The driver licence expires on ' || to_char(customer.licence_expiry, 'FMDD Mon YYYY')
            || ', before the car is due back. Pickup is on '
      end || to_char(booking.pickup_at at time zone zone, 'FMDD Mon YYYY') || '.'
    from public.bookings as booking
    join public.users as customer on customer.id = booking.user_id
    where booking.status in ('pending', 'confirmed')
      and booking.pickup_at <= now() + make_interval(days => private.expiry_warning_days())
      and customer.deleted_at is null
      and (customer.licence_expiry is null or customer.licence_expiry < (booking.return_at at time zone zone)::date)

    union all

    -- Staff whose contract (or planned last day) is coming up.
    select
      'staff.write',
      null,
      null,
      member.id,
      'staff:' || member.id || ':end:' || member.end_date,
      member.full_name || ': ' ||
        case when member.employment_type = 'contract' then 'contract ends'
          else 'last day' end ||
        case when member.end_date < today then ' has passed' else ' soon' end,
      case when member.employment_type = 'contract' then 'The contract ' else 'Their last day ' end ||
        case when member.end_date < today then 'was ' else 'is ' end ||
        to_char(member.end_date, 'FMDD Mon YYYY') ||
        '. Renew it, or mark them as left.'
    from public.staff as member
    where member.deleted_at is null
      and member.status <> 'left'
      and member.end_date <= warning_date

    union all

    -- Staff who drive customers' cars, with a licence running out.
    select
      'staff.write',
      null,
      null,
      member.id,
      'staff:' || member.id || ':licence:' || member.licence_expiry,
      member.full_name || ': driver licence ' ||
        case when member.licence_expiry < today then 'has expired'
          else 'expires soon' end,
      'Their driver licence ' ||
        case when member.licence_expiry < today then 'expired on '
          else 'expires on ' end ||
        to_char(member.licence_expiry, 'FMDD Mon YYYY') ||
        '. They can''t drive customers'' cars without one. Update it on their record.'
    from public.staff as member
    where member.deleted_at is null
      and member.status <> 'left'
      and member.licence_expiry <= warning_date
  ),
  inserted as (
    insert into public.admin_notifications (admin_id, kind, title, body, car_id, user_id, staff_id, reminder_key)
    select admin.id, 'expiry_reminder', item.title, item.body, item.car_id, item.user_id, item.staff_id, item.reminder_key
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

-- Its gst column is now called tax, so it has to be dropped first.
drop function public.report_finance_summary(date, date);
create or replace function public.report_finance_summary(from_date date, to_date date)
returns table (
  money_in numeric,
  rental_paid numeric,
  deposits_taken numeric,
  extra_charges_paid numeric,
  refunds numeric,
  net numeric,
  invoiced numeric,
  tax numeric,
  invoices_issued integer,
  charges_raised numeric,
  charges_waived numeric,
  fines_total numeric,
  fines_count integer,
  bookings_count integer,
  booked_value numeric,
  cancelled_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  period_start timestamptz := private.business_day_start(from_date);
  period_end timestamptz := private.business_day_start(to_date + 1);
begin
  perform private.check_report_request(from_date, to_date);

  return query
  with paid as (
    select payment.kind, payment.method, payment.amount
    from public.payments as payment
    where payment.status = 'paid'
      and payment.paid_at >= period_start
      and payment.paid_at < period_end
  ),
  money as (
    select
      coalesce(sum(amount) filter (where kind <> 'refund' and method <> 'deposit'), 0) as money_in,
      coalesce(sum(amount) filter (where kind = 'rental'), 0) as rental_paid,
      coalesce(sum(amount) filter (where kind = 'deposit'), 0) as deposits_taken,
      coalesce(sum(amount) filter (where kind = 'extra_charge'), 0) as extra_charges_paid,
      coalesce(sum(amount) filter (where kind = 'refund'), 0) as refunds
    from paid
  ),
  invoice_totals as (
    select coalesce(sum(invoice.total), 0) as invoiced,
      coalesce(sum(invoice.tax_amount), 0) as tax,
      count(*)::integer as issued
    from public.invoices as invoice
    where invoice.status = 'issued'
      and invoice.issued_at >= period_start
      and invoice.issued_at < period_end
  ),
  charge_totals as (
    select coalesce(sum(charge.amount) filter (where charge.waived_at is null), 0) as raised,
      coalesce(sum(charge.amount) filter (where charge.waived_at is not null), 0) as waived
    from public.booking_charges as charge
    where charge.created_at >= period_start
      and charge.created_at < period_end
  ),
  fine_totals as (
    select coalesce(sum(fine.amount), 0) as total, count(*)::integer as how_many
    from public.traffic_fines as fine
    where fine.offence_at >= period_start
      and fine.offence_at < period_end
  ),
  booking_totals as (
    -- Bookings by when the car is picked up.
    select
      count(*) filter (where booking.status not in ('cancelled', 'no_show'))::integer as how_many,
      coalesce(sum(booking.total_amount) filter (where booking.status not in ('cancelled', 'no_show')), 0) as value,
      count(*) filter (where booking.status in ('cancelled', 'no_show'))::integer as cancelled
    from public.bookings as booking
    where booking.pickup_at >= period_start
      and booking.pickup_at < period_end
  )
  select
    money.money_in::numeric(16, 2),
    money.rental_paid::numeric(16, 2),
    money.deposits_taken::numeric(16, 2),
    money.extra_charges_paid::numeric(16, 2),
    money.refunds::numeric(16, 2),
    (money.money_in - money.refunds)::numeric(16, 2),
    invoice_totals.invoiced::numeric(16, 2),
    invoice_totals.tax::numeric(16, 2),
    invoice_totals.issued,
    charge_totals.raised::numeric(16, 2),
    charge_totals.waived::numeric(16, 2),
    fine_totals.total::numeric(16, 2),
    fine_totals.how_many,
    booking_totals.how_many,
    booking_totals.value::numeric(16, 2),
    booking_totals.cancelled
  from money, invoice_totals, charge_totals, fine_totals, booking_totals;
end;
$$;

revoke all on function public.report_finance_summary(date, date) from public, anon;
grant execute on function public.report_finance_summary(date, date) to authenticated;

-- Days at the business.
create or replace function public.report_finance_by_branch(from_date date, to_date date)
returns table (
  branch_id uuid,
  branch_name text,
  bookings_count integer,
  booked_value numeric,
  money_in numeric,
  refunds numeric,
  net numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  period_start timestamptz := private.business_day_start(from_date);
  period_end timestamptz := private.business_day_start(to_date + 1);
begin
  perform private.check_report_request(from_date, to_date);

  return query
  with booking_totals as (
    select booking.pickup_branch_id as id,
      count(*)::integer as how_many,
      sum(booking.total_amount) as value
    from public.bookings as booking
    where booking.pickup_at >= period_start
      and booking.pickup_at < period_end
      and booking.status not in ('cancelled', 'no_show')
    group by booking.pickup_branch_id
  ),
  money as (
    select booking.pickup_branch_id as id,
      sum(payment.amount) filter (where payment.kind <> 'refund' and payment.method <> 'deposit') as money_in,
      sum(payment.amount) filter (where payment.kind = 'refund') as refunds
    from public.payments as payment
    join public.bookings as booking on booking.id = payment.booking_id
    where payment.status = 'paid'
      and payment.paid_at >= period_start
      and payment.paid_at < period_end
    group by booking.pickup_branch_id
  )
  select
    branch.id,
    branch.name,
    coalesce(booking_totals.how_many, 0),
    coalesce(booking_totals.value, 0)::numeric(16, 2),
    coalesce(money.money_in, 0)::numeric(16, 2),
    coalesce(money.refunds, 0)::numeric(16, 2),
    (coalesce(money.money_in, 0) - coalesce(money.refunds, 0))::numeric(16, 2)
  from public.branches as branch
  left join booking_totals on booking_totals.id = branch.id
  left join money on money.id = branch.id
  -- Archived branches only show if something happened there.
  where branch.deleted_at is null
    or booking_totals.id is not null
    or money.id is not null
  order by branch.name;
end;
$$;

-- Days at the business.
create or replace function public.report_car_utilisation(from_date date, to_date date)
returns table (
  car_id uuid,
  plate_number text,
  car_name text,
  branch_name text,
  car_status text,
  rentals integer,
  days_rented numeric,
  days_in_period integer,
  utilisation_percent numeric,
  booked_value numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  period_start timestamptz := private.business_day_start(from_date);
  period_end timestamptz := private.business_day_start(to_date + 1);
  -- Days the car could have been rented: the whole period, or up to
  -- today when the period isn't over yet.
  usable_end timestamptz := least(private.business_day_start(to_date + 1), now());
  period_days integer := to_date - from_date + 1;
begin
  perform private.check_report_request(from_date, to_date);

  return query
  with rental_time as (
    -- The part of each rental that falls inside the period.
    select booking.car_id as id,
      booking.total_amount,
      greatest(booking.picked_up_at, period_start) as started,
      least(coalesce(booking.returned_at, now()), period_end) as ended
    from public.bookings as booking
    where booking.status in ('active', 'completed')
      and booking.picked_up_at is not null
      and booking.picked_up_at < period_end
      and coalesce(booking.returned_at, now()) > period_start
  ),
  per_car as (
    select rental_time.id,
      count(*)::integer as rentals,
      sum(extract(epoch from (rental_time.ended - rental_time.started)) / 86400) as days,
      sum(rental_time.total_amount) as value
    from rental_time
    group by rental_time.id
  ),
  usable as (
    select greatest(extract(epoch from (usable_end - period_start)) / 86400, 0) as days
  )
  select
    car.id,
    car.plate_number,
    concat_ws(' ', car.year::text, car.make, car.model),
    branch.name,
    car.status,
    coalesce(per_car.rentals, 0),
    round(coalesce(per_car.days, 0)::numeric, 1),
    period_days,
    case
      when usable.days = 0 then 0
      else least(round((coalesce(per_car.days, 0) / usable.days * 100)::numeric, 1), 100)
    end,
    coalesce(per_car.value, 0)::numeric(16, 2)
  from public.cars as car
  cross join usable
  left join per_car on per_car.id = car.id
  left join public.branches as branch on branch.id = car.branch_id
  -- Archived cars only show if they were rented in the period.
  where car.deleted_at is null or per_car.id is not null
  order by 9 desc, car.plate_number;
end;
$$;

-- Days at the business.
create or replace function public.report_trends(from_date date, to_date date, period_size text)
returns table (
  period_start date,
  new_customers integer,
  bookings_made integer,
  cancellations integer,
  money_in numeric,
  refunds numeric,
  net numeric,
  complaints_opened integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_report_request(from_date, to_date);
  if period_size not in ('day', 'week', 'month') then
    raise exception 'Group by day, week or month.' using errcode = '22023';
  end if;
  if period_size = 'day' and to_date - from_date > 366 then
    raise exception 'Group by week or month for more than a year.' using errcode = '22023';
  end if;

  return query
  with periods as (
    select generated.start_day::date as start_day
    from generate_series(
      date_trunc(period_size, from_date::timestamp),
      to_date::timestamp,
      ('1 ' || period_size)::interval
    ) as generated(start_day)
  ),
  -- The day at the business each thing happened on, cut to its period.
  customers as (
    select date_trunc(period_size, (person.created_at at time zone private.business_time_zone()))::date as start_day,
      count(*)::integer as how_many
    from public.users as person
    where person.created_at >= private.business_day_start(from_date)
      and person.created_at < private.business_day_start(to_date + 1)
    group by 1
  ),
  booking_counts as (
    select date_trunc(period_size, (booking.created_at at time zone private.business_time_zone()))::date as start_day,
      count(*)::integer as made,
      count(*) filter (where booking.status in ('cancelled', 'no_show'))::integer as cancelled
    from public.bookings as booking
    where booking.created_at >= private.business_day_start(from_date)
      and booking.created_at < private.business_day_start(to_date + 1)
    group by 1
  ),
  money as (
    select date_trunc(period_size, (payment.paid_at at time zone private.business_time_zone()))::date as start_day,
      sum(payment.amount) filter (where payment.kind <> 'refund' and payment.method <> 'deposit') as money_in,
      sum(payment.amount) filter (where payment.kind = 'refund') as refunds
    from public.payments as payment
    where payment.status = 'paid'
      and payment.paid_at >= private.business_day_start(from_date)
      and payment.paid_at < private.business_day_start(to_date + 1)
    group by 1
  ),
  complaint_counts as (
    select date_trunc(period_size, (complaint.created_at at time zone private.business_time_zone()))::date as start_day,
      count(*)::integer as how_many
    from public.complaints as complaint
    where complaint.created_at >= private.business_day_start(from_date)
      and complaint.created_at < private.business_day_start(to_date + 1)
    group by 1
  )
  select
    periods.start_day,
    coalesce(customers.how_many, 0),
    coalesce(booking_counts.made, 0),
    coalesce(booking_counts.cancelled, 0),
    coalesce(money.money_in, 0)::numeric(16, 2),
    coalesce(money.refunds, 0)::numeric(16, 2),
    (coalesce(money.money_in, 0) - coalesce(money.refunds, 0))::numeric(16, 2),
    coalesce(complaint_counts.how_many, 0)
  from periods
  left join customers on customers.start_day = periods.start_day
  left join booking_counts on booking_counts.start_day = periods.start_day
  left join money on money.start_day = periods.start_day
  left join complaint_counts on complaint_counts.start_day = periods.start_day
  order by periods.start_day;
end;
$$;

-- Plus the tax and tax number names, the distance unit and what the legal
-- pages say.
create or replace function public.site_rental_terms()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'agreement_version', settings.agreement_version,
    'agreement_text', settings.agreement_text,
    'minimum_driver_age', settings.minimum_driver_age,
    'daily_km_allowance', settings.daily_km_allowance,
    'extra_km_fee', settings.extra_km_fee,
    'late_grace_minutes', settings.late_grace_minutes,
    'cleaning_fee', settings.cleaning_fee,
    'refuel_fee_per_percent', settings.refuel_fee_per_percent,
    'tax_rate', settings.tax_rate,
    'business_name', settings.business_name,
    'business_tax_number', settings.business_tax_number,
    'business_address', settings.business_address,
    'business_email', settings.business_email,
    'business_phone', settings.business_phone,
    'privacy_law_name', settings.privacy_law_name,
    'privacy_regulator_name', settings.privacy_regulator_name,
    'privacy_regulator_url', settings.privacy_regulator_url,
    'consumer_law_name', settings.consumer_law_name,
    'consumer_regulator_name', settings.consumer_regulator_name,
    'consumer_regulator_url', settings.consumer_regulator_url
  )
  from public.rental_settings as settings;
$$;

-- The tax by its new name.
create or replace function public.site_quote(
  target_car_id uuid,
  pickup_branch uuid,
  return_branch uuid,
  pickup timestamptz,
  return_by timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer;
  priced record;
  fee numeric := 0;
  rate numeric;
  rental_total numeric;
  problems text[] := '{}';
  problem text;
begin
  if not private.car_is_on_website(target_car_id) then
    raise exception 'This car can''t be booked right now.' using errcode = 'P0001';
  end if;
  -- New: the car is picked up where it is. Pricing rules can be set per
  -- branch, so another branch could give a different price.
  if site_quote.pickup_branch is distinct from (
    select car.branch_id from public.cars as car where car.id = target_car_id
  ) then
    raise exception 'This car can only be picked up from its own branch. Pick that branch for pickup.'
      using errcode = 'P0001';
  end if;
  if not private.branch_is_open_for_bookings(pickup_branch)
    or not private.branch_is_open_for_bookings(return_branch) then
    raise exception 'Pick an open branch for pickup and return.' using errcode = 'P0001';
  end if;
  if pickup is null or return_by is null or return_by <= pickup then
    raise exception 'The return must be after the pickup.' using errcode = 'P0001';
  end if;

  days := greatest(1, ceil(extract(epoch from (return_by - pickup)) / 86400))::int;
  select * into priced from private.apply_pricing_rules(target_car_id, pickup_branch, pickup, days);

  if return_branch <> pickup_branch then
    select branch.one_way_fee into fee from public.branches as branch where branch.id = return_branch;
  end if;

  select settings.tax_rate into rate from public.rental_settings as settings;
  rental_total := priced.daily_rate * days;

  if pickup < now() + interval '2 hours' then
    problems := problems || 'Pick a pickup time at least 2 hours from now.'::text;
  end if;
  if pickup > now() + interval '180 days' then
    problems := problems || 'Bookings open up to 180 days ahead.'::text;
  end if;
  if days > 60 then
    problems := problems || 'Book at most 60 days at a time. For longer rentals, contact the branch.'::text;
  end if;
  if private.car_is_taken(target_car_id, pickup, return_by) then
    problems := problems || 'This car is already booked for some of that time.'::text;
  end if;
  problem := private.branch_hours_problem(pickup_branch, pickup, false);
  if problem is not null then
    problems := problems || ('Pickup: ' || problem);
  end if;
  problem := private.branch_hours_problem(return_branch, return_by, true);
  if problem is not null then
    problems := problems || ('Return: ' || problem);
  end if;

  return jsonb_build_object(
    'rental_days', days,
    'daily_rate', priced.daily_rate,
    'base_daily_rate', priced.base_rate,
    'pricing_note', priced.note,
    'rental_total', rental_total,
    'one_way_fee', coalesce(fee, 0),
    'total', rental_total + coalesce(fee, 0),
    -- Prices include the tax (tax_rate is a percentage, e.g. 10): the tax part of the total.
    'tax_included', private.round_money((rental_total + coalesce(fee, 0)) * rate / (100 + rate)),
    'problems', to_jsonb(problems),
    'can_book', cardinality(problems) = 0
  );
end;
$$;

-- Dates and times at the business.
create or replace function public.site_book_car(
  target_car_id uuid,
  pickup_branch uuid,
  return_branch uuid,
  pickup timestamptz,
  return_by timestamptz,
  signed_name text,
  agreement_version text,
  notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  settings public.rental_settings;
  quote jsonb;
  driver_age integer;
  clean_signature text := btrim(coalesce(site_book_car.signed_name, ''));
  clean_notes text := nullif(btrim(coalesce(site_book_car.notes, '')), '');
  car_name text;
  new_booking public.bookings;
begin
  -- New: only one booking at a time per customer. Without this, two
  -- requests sent together could both count 2 upcoming bookings and
  -- both go through, ending with 4. The lock is released by itself
  -- when this call finishes. The text before the id keeps this lock
  -- apart from any other lock that uses a customer id.
  perform pg_advisory_xact_lock(hashtextextended('site_book_car:' || customer.id::text, 0));

  select * into settings from public.rental_settings;

  if customer.verification_status <> 'verified' then
    raise exception 'Your licence has to be checked before you can book. Send it from your account page.'
      using errcode = 'P0001', hint = 'not_verified';
  end if;
  if customer.licence_number is null or customer.licence_expiry is null or customer.date_of_birth is null then
    raise exception 'Add your licence details and date of birth on your account page first.'
      using errcode = 'P0001', hint = 'missing_licence';
  end if;

  -- Checks the car, branches (pickup at the car's own branch) and
  -- dates, and works out the price.
  quote := public.site_quote(target_car_id, pickup_branch, return_branch, pickup, return_by);
  if not (quote ->> 'can_book')::boolean then
    raise exception '%', quote -> 'problems' ->> 0 using errcode = 'P0001';
  end if;

  driver_age := extract(year from age((pickup at time zone private.business_time_zone())::date, customer.date_of_birth))::int;
  if driver_age < settings.minimum_driver_age then
    raise exception 'Drivers must be at least % years old at pickup.', settings.minimum_driver_age
      using errcode = 'P0001';
  end if;
  if customer.licence_expiry < (return_by at time zone private.business_time_zone())::date then
    raise exception 'Your licence expires before the return date. Update it on your account page.'
      using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.bookings as booking
    where booking.user_id = customer.id and booking.status in ('pending', 'confirmed')
  ) >= 3 then
    raise exception 'You can have up to 3 upcoming bookings at a time.' using errcode = 'P0001';
  end if;

  if site_book_car.agreement_version is distinct from settings.agreement_version then
    raise exception 'The rental agreement was just updated. Read it again before you book.'
      using errcode = 'P0001', hint = 'agreement_changed';
  end if;
  if lower(clean_signature) <> lower(btrim(customer.full_name)) then
    raise exception 'Type your full name exactly as it is on your account (%) to sign.', customer.full_name
      using errcode = 'P0001';
  end if;
  if clean_notes is not null and char_length(clean_notes) > 500 then
    raise exception 'Keep the note under 500 characters.' using errcode = 'P0001';
  end if;

  begin
    insert into public.bookings (
      user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at,
      status, source, notes, agreement_version, agreement_signed_name, agreement_signed_at
    )
    values (
      customer.id, target_car_id, pickup_branch, return_branch, pickup, return_by,
      'pending', 'website', clean_notes, settings.agreement_version, clean_signature, now()
    )
    returning * into new_booking;
  exception
    when exclusion_violation then
      raise exception 'Sorry, someone just booked this car for some of that time. Pick other times or another car.'
        using errcode = 'P0001';
  end;

  select car.make || ' ' || car.model into car_name from public.cars as car where car.id = target_car_id;

  perform private.log_customer_activity(customer.id, 'booking_requested',
    'Asked to book ' || car_name || ', ' || private.local_time_text(pickup) || ' to '
      || private.local_time_text(return_by) || ' (' || new_booking.booking_number || ')',
    new_booking.id);
  perform private.notify_admins_with('bookings.write', 'website_booking',
    'Booking request ' || new_booking.booking_number || ': ' || car_name,
    customer.full_name || ' asked on the website to book ' || car_name || ' from '
      || private.local_time_text(pickup) || ' to ' || private.local_time_text(return_by)
      || ' (local time). Confirm or cancel it.',
    about_booking => new_booking.id);

  return jsonb_build_object('id', new_booking.id, 'booking_number', new_booking.booking_number);
end;
$$;

-- Licence numbers and states from any country.
create or replace function public.site_update_my_profile(
  full_name text,
  phone text default null,
  city text default null,
  date_of_birth date default null,
  licence_number text default null,
  licence_state text default null,
  licence_expiry date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  clean_name text := btrim(coalesce(site_update_my_profile.full_name, ''));
  clean_phone text := nullif(btrim(coalesce(site_update_my_profile.phone, '')), '');
  clean_licence text := nullif(upper(btrim(coalesce(site_update_my_profile.licence_number, ''))), '');
  clean_state text := nullif(btrim(coalesce(site_update_my_profile.licence_state, '')), '');
  name_changed boolean;
  licence_changed boolean;
  next_status text;
begin
  if char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'Enter your full name (2 to 120 characters).' using errcode = 'P0001';
  end if;
  -- New: the same rule as the users_phone_format check on the table,
  -- so the customer reads this instead of a database error.
  if clean_phone is not null and clean_phone !~ '^\+?[0-9 ()-]{6,20}$' then
    raise exception 'Enter a phone number using only digits, spaces, brackets or dashes (6 to 20 characters), like +44 20 7946 0123.'
      using errcode = 'P0001';
  end if;
  if clean_licence is not null and clean_licence !~ '^[A-Z0-9 ./-]{3,30}$' then
    raise exception 'Enter the licence number as it is on the card (3 to 30 letters or digits).'
      using errcode = 'P0001';
  end if;
  if clean_state is not null and char_length(clean_state) not between 2 and 60 then
    raise exception 'Enter the state, province or region that issued the licence (2 to 60 characters).'
      using errcode = 'P0001';
  end if;
  if site_update_my_profile.licence_expiry is not null and site_update_my_profile.licence_expiry < private.business_today() then
    raise exception 'This licence has expired. Add your current licence.' using errcode = 'P0001';
  end if;
  -- The same 16-year rule as before, with a clearer message.
  if site_update_my_profile.date_of_birth is not null
    and site_update_my_profile.date_of_birth > private.business_today() - interval '16 years' then
    raise exception 'Check your date of birth: you must be at least 16 years old.' using errcode = 'P0001';
  end if;
  -- New: a date more than 120 years ago is a typing mistake.
  if site_update_my_profile.date_of_birth is not null
    and site_update_my_profile.date_of_birth < private.business_today() - interval '120 years' then
    raise exception 'Check your date of birth: it is more than 120 years ago.' using errcode = 'P0001';
  end if;

  -- Changing only capital letters or spaces around the name doesn't
  -- count as a new name.
  name_changed := lower(clean_name) is distinct from lower(btrim(customer.full_name));
  licence_changed :=
    clean_licence is distinct from customer.licence_number
    or clean_state is distinct from customer.licence_state
    or site_update_my_profile.licence_expiry is distinct from customer.licence_expiry
    or site_update_my_profile.date_of_birth is distinct from customer.date_of_birth;

  next_status := customer.verification_status;
  if (name_changed or licence_changed) and customer.verification_status = 'verified' then
    next_status := 'unverified';
  end if;

  update public.users
  set full_name = clean_name,
      phone = clean_phone,
      city = nullif(btrim(coalesce(site_update_my_profile.city, '')), ''),
      date_of_birth = site_update_my_profile.date_of_birth,
      licence_number = clean_licence,
      licence_state = clean_state,
      licence_expiry = site_update_my_profile.licence_expiry,
      verification_status = next_status
  where users.id = customer.id;

  if next_status <> customer.verification_status then
    perform private.log_customer_activity(customer.id, 'profile_updated',
      case when licence_changed
        then 'Changed their licence details, so their licence has to be checked again'
        else 'Changed their name, so their licence has to be checked again'
      end);
  else
    perform private.log_customer_activity(customer.id, 'profile_updated', 'Updated their details');
  end if;

  return public.site_my_profile();
end;
$$;

-- Invoices with their tax and currency.
create or replace function private.site_booking_json(target_booking_id uuid, with_details boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'id', booking.id,
    'booking_number', booking.booking_number,
    'status', booking.status,
    'source', booking.source,
    'pickup_at', booking.pickup_at,
    'return_at', booking.return_at,
    'rental_days', booking.rental_days,
    'daily_rate', booking.daily_rate,
    'base_daily_rate', booking.base_daily_rate,
    'pricing_note', booking.pricing_note,
    'discount_amount', booking.discount_amount,
    'total_amount', booking.total_amount,
    'deposit_amount', booking.deposit_amount,
    'cancel_reason', booking.cancel_reason,
    'picked_up_at', booking.picked_up_at,
    'returned_at', booking.returned_at,
    'cancelled_at', booking.cancelled_at,
    'agreement_version', booking.agreement_version,
    'agreement_signed_name', booking.agreement_signed_name,
    'agreement_signed_at', booking.agreement_signed_at,
    'created_at', booking.created_at,
    'can_cancel', booking.status in ('pending', 'confirmed') and booking.pickup_at > now(),
    'car', jsonb_build_object(
      'id', car.id, 'make', car.make, 'model', car.model, 'year', car.year,
      'category', car.category, 'transmission', car.transmission, 'seats', car.seats,
      'image_url', car.image_url, 'plate_number', car.plate_number
    ),
    'pickup_branch', jsonb_build_object(
      'id', pickup_branch.id, 'name', pickup_branch.name, 'city', pickup_branch.city,
      'address', pickup_branch.address, 'phone', pickup_branch.phone
    ),
    'return_branch', jsonb_build_object(
      'id', return_branch.id, 'name', return_branch.name, 'city', return_branch.city,
      'address', return_branch.address, 'phone', return_branch.phone
    ),
    'money', private.booking_money(booking.id)
  )
  into result
  from public.bookings as booking
  join public.cars as car on car.id = booking.car_id
  join public.branches as pickup_branch on pickup_branch.id = booking.pickup_branch_id
  join public.branches as return_branch on return_branch.id = booking.return_branch_id
  where booking.id = target_booking_id;

  if result is null or not with_details then
    return result;
  end if;

  return result || jsonb_build_object(
    'charges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', charge.id, 'kind', charge.kind, 'description', charge.description,
        'amount', charge.amount, 'waived', charge.waived_at is not null, 'created_at', charge.created_at
      ) order by charge.created_at)
      from public.booking_charges as charge
      where charge.booking_id = target_booking_id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', payment.id, 'kind', payment.kind, 'method', payment.method, 'amount', payment.amount,
        'status', payment.status, 'paid_at', payment.paid_at, 'receipt_number', payment.receipt_number,
        'created_at', payment.created_at
      ) order by payment.created_at)
      from public.payments as payment
      where payment.booking_id = target_booking_id
    ), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', invoice.id, 'invoice_number', invoice.invoice_number, 'status', invoice.status,
        'issued_at', invoice.issued_at, 'total', invoice.total, 'tax_amount', invoice.tax_amount,
        'tax_name', invoice.tax_name, 'currency_code', invoice.currency_code,
        'amount_paid', invoice.amount_paid
      ) order by invoice.issued_at)
      from public.invoices as invoice
      where invoice.booking_id = target_booking_id
    ), '[]'::jsonb),
    'fines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', fine.id, 'offence_at', fine.offence_at, 'offence_type', fine.offence_type,
        'issuer', fine.issuer, 'notice_number', fine.notice_number, 'amount', fine.amount,
        'due_date', fine.due_date, 'status', fine.status
      ) order by fine.offence_at)
      from public.traffic_fines as fine
      where fine.booking_id = target_booking_id and fine.status <> 'cancelled'
    ), '[]'::jsonb)
  );
end;
$$;

-- The tax by its new name.
create or replace function public.site_my_invoice(target_invoice_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
  result jsonb;
begin
  select jsonb_build_object(
    'id', invoice.id, 'invoice_number', invoice.invoice_number, 'status', invoice.status,
    'issued_at', invoice.issued_at, 'business_name', invoice.business_name,
    'business_tax_number', invoice.business_tax_number, 'business_address', invoice.business_address,
    'customer_name', invoice.customer_name, 'customer_email', invoice.customer_email,
    'lines', invoice.lines, 'total', invoice.total, 'tax_rate', invoice.tax_rate,
    'tax_amount', invoice.tax_amount, 'tax_name', invoice.tax_name,
    'tax_number_label', invoice.tax_number_label, 'currency_code', invoice.currency_code, 'amount_paid', invoice.amount_paid,
    'void_reason', invoice.void_reason, 'voided_at', invoice.voided_at,
    'booking_id', booking.id, 'booking_number', booking.booking_number
  )
  into result
  from public.invoices as invoice
  join public.bookings as booking on booking.id = invoice.booking_id
  where invoice.id = target_invoice_id and booking.user_id = customer.id;
  return result;
end;
$$;

-- Nothing uses these any more.
drop function private.sydney_text(timestamptz);
drop function private.sydney_day_start(date);
drop function private.is_valid_abn(text);
