-- =====================================================================
-- The customer website
--
-- Customers use the Flux website (the rental-website repository) to
-- look at cars, sign up, get their licence checked, book a car, follow
-- their bookings and payments, raise complaints, ask questions and read
-- messages. This migration adds everything the website needs.
--
-- How the website talks to the database
-- --------------------------------------
-- Customers never read or write the tables directly. Every page calls
-- one of the site_* functions below (supabase.rpc("site_..."), one per
-- job, each with its own checks. That way:
--   * customers only ever see the columns meant for them (no VINs,
--     insurance policy numbers, admin notes or other customers),
--   * every rule (verified licence, minimum age, opening hours, no
--     double booking, account on hold...) lives in one place,
--   * the admin tables keep their admin-only Row Level Security.
--
-- How admins monitor and control the website
-- ------------------------------------------
--   * users.status: 'suspended' puts an account on hold (the customer
--     can look and cancel, but can't book, complain or ask), 'banned'
--     closes it (the website shows nothing but a "closed" page).
--     Every site_* function checks it on every call.
--   * Archiving a customer closes their website account too.
--   * Cars: only 'available' and 'in_use' cars that aren't archived,
--     at an open branch, are shown and can be booked.
--   * website_accounts: when each customer signed up and was last seen.
--   * customer_activity: what each customer did on the website.
--   * bookings.source = 'website' marks booking requests from the
--     website. They start as 'pending' until an admin confirms them.
--   * The bell: admins who can act get a message for each new booking
--     request, cancellation, verification request, complaint and question.
--   * Changes customers make are also in the audit log, with their email.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. website_accounts: one row per customer who uses the website
-- ---------------------------------------------------------------------
create table public.website_accounts (
  user_id uuid primary key references public.users (id) on delete cascade,
  signed_up_at timestamptz not null default now(),
  -- Updated at most every 5 minutes while they use the website.
  last_seen_at timestamptz not null default now(),
  -- Messages sent after this are "new" in their inbox.
  inbox_read_at timestamptz,
  -- How they sign in: 'email' (email + password) or 'google'.
  sign_in_method text not null default 'email',
  constraint website_accounts_sign_in_method_check check (sign_in_method in ('email', 'google', 'other'))
);

create index website_accounts_last_seen_idx on public.website_accounts (last_seen_at desc);

alter table public.website_accounts enable row level security;

create policy "Admins who can see customers can see website accounts"
on public.website_accounts for select
to authenticated
using ((select private.has_permission('users.read')));

-- ---------------------------------------------------------------------
-- 2. customer_activity: what customers did on the website
--    Written only by the site_* functions. Admins read it on the
--    customer's page.
-- ---------------------------------------------------------------------
create table public.customer_activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null,
  -- One line for people, e.g. "Asked to book Toyota Corolla, 3–5 Jan".
  summary text not null,
  booking_id uuid references public.bookings (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint customer_activity_kind_check check (kind in (
    'signed_up', 'linked_account', 'profile_updated', 'verification_submitted',
    'document_uploaded', 'booking_requested', 'booking_cancelled',
    'complaint_raised', 'question_asked'
  )),
  constraint customer_activity_summary_length check (char_length(summary) between 1 and 300)
);

create index customer_activity_user_idx on public.customer_activity (user_id, created_at desc);
create index customer_activity_created_idx on public.customer_activity (created_at desc);
create index customer_activity_booking_idx on public.customer_activity (booking_id);

alter table public.customer_activity enable row level security;

create policy "Admins who can see customers can see website activity"
on public.customer_activity for select
to authenticated
using ((select private.has_permission('users.read')));

-- ---------------------------------------------------------------------
-- 3. Where a booking came from, and which booking a complaint is about
-- ---------------------------------------------------------------------
alter table public.bookings
  -- 'desk' = entered by an admin, 'website' = requested by the customer.
  add column source text not null default 'desk',
  add constraint bookings_source_check check (source in ('desk', 'website'));

create index bookings_source_idx on public.bookings (source, created_at desc);

alter table public.complaints
  -- The booking a customer complained about (from the website). Null
  -- for complaints entered in the admin panel.
  add column booking_id uuid references public.bookings (id) on delete set null;

create index complaints_booking_id_idx on public.complaints (booking_id);

-- ---------------------------------------------------------------------
-- 4. Bell messages about the website
-- ---------------------------------------------------------------------
alter table public.admin_notifications
  -- The booking or customer question a message is about.
  add column booking_id uuid references public.bookings (id) on delete cascade,
  add column query_id uuid references public.car_queries (id) on delete cascade;

create index admin_notifications_booking_id_idx on public.admin_notifications (booking_id);
create index admin_notifications_query_id_idx on public.admin_notifications (query_id);

alter table public.admin_notifications
  drop constraint admin_notifications_kind_check,
  add constraint admin_notifications_kind_check check (kind in (
    'complaint_assigned', 'expiry_reminder',
    'website_booking', 'website_verification', 'website_complaint', 'website_question'
  ));

-- Sends a bell message to every active admin who has the permission.
create or replace function private.notify_admins_with(
  permission_key text,
  message_kind text,
  message_title text,
  message_body text,
  about_booking uuid default null,
  about_complaint uuid default null,
  about_user uuid default null,
  about_query uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_notifications
    (admin_id, kind, title, body, booking_id, complaint_id, user_id, query_id)
  select admin.id, message_kind, left(message_title, 150), left(message_body, 1000),
         about_booking, about_complaint, about_user, about_query
  from public.admins as admin
  where admin.status = 'active'
    and admin.deleted_at is null
    and private.admin_has_permission(admin.id, permission_key);
end;
$$;

revoke all on function private.notify_admins_with(text, text, text, text, uuid, uuid, uuid, uuid) from public;

-- ---------------------------------------------------------------------
-- 5. Helpers: who is the signed-in customer?
-- ---------------------------------------------------------------------

-- The signed-in person's customer row (not archived), or null.
create or replace function private.website_customer()
returns public.users
language sql
stable
security definer
set search_path = ''
as $$
  select customer.*
  from public.users as customer
  where customer.auth_user_id = (select auth.uid())
    and customer.deleted_at is null
  limit 1;
$$;

revoke all on function private.website_customer() from public;

-- The signed-in customer's id, only while their account is active.
-- Used by the storage rule for licence uploads.
create or replace function private.my_active_customer_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select customer.id
  from public.users as customer
  where customer.auth_user_id = (select auth.uid())
    and customer.deleted_at is null
    and customer.status = 'active'
  limit 1;
$$;

revoke all on function private.my_active_customer_id() from public;
grant execute on function private.my_active_customer_id() to authenticated;

-- The signed-in customer, or an error the website can show.
--   allow_on_hold = true:  a suspended ("on hold") account may do this
--                          (look at their things, cancel a booking).
--   allow_on_hold = false: only an active account may (book, complain...).
-- A banned (closed) account may never do anything.
create or replace function private.require_website_customer(allow_on_hold boolean)
returns public.users
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first.' using errcode = '42501', hint = 'not_signed_in';
  end if;

  customer := private.website_customer();
  if customer.id is null then
    raise exception 'Finish setting up your Flux account first.'
      using errcode = 'P0001', hint = 'no_customer_account';
  end if;
  if customer.status = 'banned' then
    raise exception 'This account has been closed. Contact Flux if you think this is a mistake.'
      using errcode = '42501', hint = 'account_closed';
  end if;
  if customer.status = 'suspended' and not allow_on_hold then
    raise exception 'Your account is on hold, so you can''t do this right now. Contact Flux to sort it out.'
      using errcode = '42501', hint = 'account_on_hold';
  end if;
  return customer;
end;
$$;

revoke all on function private.require_website_customer(boolean) from public;

create or replace function private.log_customer_activity(
  customer_id uuid,
  activity_kind text,
  activity_summary text,
  about_booking uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.customer_activity (user_id, kind, summary, booking_id)
  values (customer_id, activity_kind, left(activity_summary, 300), about_booking);
$$;

revoke all on function private.log_customer_activity(uuid, text, text, uuid) from public;

-- Is the signed-in login's email really theirs?
--   * Google (or another provider) checked it.
--   * Email + password: only when Supabase sent a confirmation email
--     and they clicked it. With "Confirm email" turned off, Supabase
--     marks every new email as confirmed without checking, so that
--     doesn't count.
-- Only then may a new login take over a customer record an admin made
-- earlier with the same email.
create or replace function private.login_email_is_checked(login_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  checked boolean;
begin
  select login.email_confirmed_at is not null
         and (login.confirmation_sent_at is not null
              or coalesce(login.raw_app_meta_data ->> 'provider', 'email') <> 'email')
  into checked
  from auth.users as login
  where login.id = login_id;
  return coalesce(checked, false);
end;
$$;

revoke all on function private.login_email_is_checked(uuid) from public;

-- Text for "3 Jan 10:00" in Sydney time.
create or replace function private.sydney_text(at_time timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(at_time at time zone 'Australia/Sydney', 'FMDD Mon HH24:MI');
$$;

revoke all on function private.sydney_text(timestamptz) from public;

-- A car customers may see and book: not archived, available or out on
-- a rental (it can still be booked for later), at an open branch.
create or replace function private.car_is_on_website(target_car_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cars as car
    join public.branches as branch on branch.id = car.branch_id
    where car.id = target_car_id
      and car.deleted_at is null
      and car.status in ('available', 'in_use')
      and branch.is_active
      and branch.deleted_at is null
  );
$$;

revoke all on function private.car_is_on_website(uuid) from public;

create or replace function private.branch_is_open_for_bookings(target_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.branches as branch
    where branch.id = target_branch_id and branch.is_active and branch.deleted_at is null
  );
$$;

revoke all on function private.branch_is_open_for_bookings(uuid) from public;

-- Does the car already have a booking that overlaps these times?
create or replace function private.car_is_taken(target_car_id uuid, pickup timestamptz, return_by timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings as booking
    where booking.car_id = target_car_id
      and booking.status in ('pending', 'confirmed', 'active')
      and tstzrange(booking.pickup_at, booking.return_at) && tstzrange(pickup, return_by)
  );
$$;

revoke all on function private.car_is_taken(uuid, timestamptz, timestamptz) from public;

-- Escapes % and _ so search text is matched as typed.
create or replace function private.like_pattern(search_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(left(btrim(search_text), 60), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

revoke all on function private.like_pattern(text) from public;

-- The money of one booking, the same way the admin panel adds it up
-- (src/features/bookings/bookingMoney.ts): rental price, rental paid
-- (minus its refunds), charges not waived, charges paid.
create or replace function private.booking_money(target_booking_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with booking as (
    select total_amount from public.bookings where id = target_booking_id
  ),
  paid as (
    select
      coalesce(sum(payment.amount) filter (where payment.kind = 'rental'), 0)
        - coalesce(sum(payment.amount) filter (where payment.kind = 'refund' and original.kind = 'rental'), 0)
        as rental_paid,
      coalesce(sum(payment.amount) filter (where payment.kind = 'extra_charge'), 0)
        - coalesce(sum(payment.amount) filter (where payment.kind = 'refund' and original.kind = 'extra_charge'), 0)
        as charges_paid,
      coalesce(sum(payment.amount) filter (where payment.kind = 'deposit'), 0) as deposit_taken,
      coalesce(sum(payment.amount) filter (where payment.kind = 'refund'), 0) as refunded
    from public.payments as payment
    left join public.payments as original on original.id = payment.refund_of
    where payment.booking_id = target_booking_id and payment.status = 'paid'
  ),
  charges as (
    select coalesce(sum(charge.amount), 0) as charges_due
    from public.booking_charges as charge
    where charge.booking_id = target_booking_id and charge.waived_at is null
  )
  select jsonb_build_object(
    'rental_price', booking.total_amount,
    'rental_paid', paid.rental_paid,
    'rental_owed', booking.total_amount - paid.rental_paid,
    'charges_due', charges.charges_due,
    'charges_paid', paid.charges_paid,
    'charges_owed', charges.charges_due - paid.charges_paid,
    'deposit_taken', paid.deposit_taken,
    'refunded', paid.refunded
  )
  from booking, paid, charges;
$$;

revoke all on function private.booking_money(uuid) from public;

-- ---------------------------------------------------------------------
-- 6. What anyone can see: branches, cars, prices, rental terms
-- ---------------------------------------------------------------------

-- Open branches, with their opening hours and how many cars they have.
create or replace function public.site_branches()
returns table (
  id uuid,
  name text,
  address text,
  city text,
  phone text,
  email text,
  opening_hours text,
  after_hours_return boolean,
  one_way_fee numeric,
  hours jsonb,
  car_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    branch.id, branch.name, branch.address, branch.city, branch.phone, branch.email,
    branch.opening_hours, branch.after_hours_return, branch.one_way_fee,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', day.weekday,
        'opens_at', to_char(day.opens_at, 'HH24:MI'),
        'closes_at', to_char(day.closes_at, 'HH24:MI')
      ) order by day.weekday)
      from public.branch_hours as day
      where day.branch_id = branch.id
    ), '[]'::jsonb),
    (
      select count(*)::int from public.cars as car
      where car.branch_id = branch.id and car.deleted_at is null
        and car.status in ('available', 'in_use')
    )
  from public.branches as branch
  where branch.is_active and branch.deleted_at is null
  order by branch.city, branch.name;
$$;

-- Cars customers can book, with optional filters. With both dates,
-- cars already booked for any part of that time are left out.
create or replace function public.site_cars(
  branch uuid default null,
  car_category text default null,
  car_transmission text default null,
  min_seats integer default null,
  max_daily_rate numeric default null,
  pickup timestamptz default null,
  return_by timestamptz default null,
  search text default null
)
returns table (
  id uuid,
  make text,
  model text,
  year integer,
  color text,
  seats smallint,
  category text,
  transmission text,
  fuel_type text,
  daily_rate numeric,
  image_url text,
  branch_id uuid,
  branch_name text,
  branch_city text,
  insurance_cover text,
  insurance_excess numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    car.id, car.make, car.model, car.year, car.color, car.seats, car.category,
    car.transmission, car.fuel_type, car.daily_rate, car.image_url,
    branch.id, branch.name, branch.city, car.insurance_cover, car.insurance_excess
  from public.cars as car
  join public.branches as branch on branch.id = car.branch_id
  where car.deleted_at is null
    and car.status in ('available', 'in_use')
    and branch.is_active
    and branch.deleted_at is null
    and (site_cars.branch is null or car.branch_id = site_cars.branch)
    and (site_cars.car_category is null or car.category = site_cars.car_category)
    and (site_cars.car_transmission is null or car.transmission = site_cars.car_transmission)
    and (site_cars.min_seats is null or car.seats >= site_cars.min_seats)
    and (site_cars.max_daily_rate is null or car.daily_rate <= site_cars.max_daily_rate)
    and (
      site_cars.search is null or btrim(site_cars.search) = ''
      or (car.make || ' ' || car.model) ilike private.like_pattern(site_cars.search)
    )
    and (
      site_cars.pickup is null or site_cars.return_by is null
      or site_cars.return_by <= site_cars.pickup
      or not private.car_is_taken(car.id, site_cars.pickup, site_cars.return_by)
    )
  order by car.daily_rate, car.make, car.model
  limit 200;
$$;

-- One car for its page: the details, its branch, and the times it is
-- already booked (dates only, nothing about who booked it).
create or replace function public.site_car(target_car_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', car.id,
    'make', car.make,
    'model', car.model,
    'year', car.year,
    'color', car.color,
    'seats', car.seats,
    'category', car.category,
    'transmission', car.transmission,
    'fuel_type', car.fuel_type,
    'daily_rate', car.daily_rate,
    'image_url', car.image_url,
    'insurance_cover', car.insurance_cover,
    'insurance_excess', car.insurance_excess,
    'branch', jsonb_build_object(
      'id', branch.id, 'name', branch.name, 'city', branch.city, 'address', branch.address,
      'phone', branch.phone, 'after_hours_return', branch.after_hours_return
    ),
    'booked', coalesce((
      select jsonb_agg(jsonb_build_object('from', booking.pickup_at, 'to', booking.return_at)
                       order by booking.pickup_at)
      from public.bookings as booking
      where booking.car_id = car.id
        and booking.status in ('pending', 'confirmed', 'active')
        and booking.return_at > now()
        and booking.pickup_at < now() + interval '180 days'
    ), '[]'::jsonb)
  )
  from public.cars as car
  join public.branches as branch on branch.id = car.branch_id
  where car.id = target_car_id
    and private.car_is_on_website(car.id);
$$;

-- The price before booking, with everything that would stop the booking
-- (car taken, branch closed at that time).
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

  select settings.gst_rate into rate from public.rental_settings as settings;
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
    -- Prices include GST (gst_rate is a percentage, e.g. 10): the GST part of the total.
    'gst_included', round((rental_total + coalesce(fee, 0)) * rate / (100 + rate), 2),
    'problems', to_jsonb(problems),
    'can_book', cardinality(problems) = 0
  );
end;
$$;

-- What customers agree to, and the business details for receipts.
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
    'gst_rate', settings.gst_rate,
    'business_name', settings.business_name,
    'business_abn', settings.business_abn,
    'business_address', settings.business_address,
    'business_email', settings.business_email,
    'business_phone', settings.business_phone
  )
  from public.rental_settings as settings;
$$;

-- ---------------------------------------------------------------------
-- 7. The customer's account
-- ---------------------------------------------------------------------

-- Everything the website shows about the signed-in customer, or null
-- when this login has no customer account yet. Also notes when they
-- were last seen (at most every 5 minutes).
create or replace function public.site_my_profile()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users;
  latest record;
  file_count integer := 0;
  account public.website_accounts;
begin
  if (select auth.uid()) is null then
    return null;
  end if;
  customer := private.website_customer();
  if customer.id is null then
    return null;
  end if;

  update public.website_accounts
  set last_seen_at = now()
  where user_id = customer.id and last_seen_at < now() - interval '5 minutes';

  select * into account from public.website_accounts where user_id = customer.id;

  select request.id, request.status, request.document_type, request.rejection_reason,
         request.created_at, request.reviewed_at
  into latest
  from public.verification_requests as request
  where request.user_id = customer.id
  order by request.created_at desc
  limit 1;

  if latest.id is not null then
    select count(*)::int into file_count
    from public.verification_documents as document
    where document.request_id = latest.id and document.deleted_at is null;
  end if;

  return jsonb_build_object(
    'id', customer.id,
    'full_name', customer.full_name,
    'email', customer.email,
    'phone', customer.phone,
    'city', customer.city,
    'status', customer.status,
    'verification_status', customer.verification_status,
    'licence_number', customer.licence_number,
    'licence_state', customer.licence_state,
    'licence_expiry', customer.licence_expiry,
    'date_of_birth', customer.date_of_birth,
    'created_at', customer.created_at,
    'inbox_read_at', account.inbox_read_at,
    'latest_verification', case when latest.id is null then null else jsonb_build_object(
      'id', latest.id,
      'status', latest.status,
      'document_type', latest.document_type,
      'rejection_reason', latest.rejection_reason,
      'created_at', latest.created_at,
      'reviewed_at', latest.reviewed_at,
      'file_count', file_count
    ) end
  );
end;
$$;

-- Creates the customer account for the signed-in login, right after
-- sign-up (or the first Google sign-in). If an admin already made a
-- customer record with this email, the login is linked to it instead,
-- but only when the email was really checked (see
-- private.login_email_is_checked).
create or replace function public.site_start_customer_account(full_name text, phone text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  login_id uuid := (select auth.uid());
  login_email text := lower(btrim(coalesce((select auth.jwt() ->> 'email'), '')));
  provider text := coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), 'email');
  clean_name text := btrim(coalesce(site_start_customer_account.full_name, ''));
  clean_phone text := nullif(btrim(coalesce(site_start_customer_account.phone, '')), '');
  existing public.users;
  new_id uuid;
begin
  if login_id is null then
    raise exception 'Sign in first.' using errcode = '42501', hint = 'not_signed_in';
  end if;

  -- Admin logins stay admin logins (see create-admin: the same rule
  -- the other way round).
  if exists (select 1 from public.admins where admins.id = login_id) then
    raise exception 'This login belongs to a Flux admin. Use a different email to rent a car.'
      using errcode = '42501', hint = 'admin_login';
  end if;

  -- Already set up: nothing to do.
  select * into existing from public.users as customer where customer.auth_user_id = login_id;
  if existing.id is not null then
    if existing.deleted_at is not null then
      raise exception 'This account has been closed. Contact Flux if you think this is a mistake.'
        using errcode = '42501', hint = 'account_closed';
    end if;
    return public.site_my_profile();
  end if;

  if char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'Enter your full name (2 to 120 characters).' using errcode = 'P0001';
  end if;
  if login_email = '' then
    raise exception 'This login has no email address.' using errcode = 'P0001';
  end if;

  if provider not in ('email', 'google') then
    provider := 'other';
  end if;

  select * into existing from public.users as customer where lower(customer.email) = login_email;

  if existing.id is not null then
    if existing.deleted_at is not null or existing.status = 'banned' then
      raise exception 'This account has been closed. Contact Flux if you think this is a mistake.'
        using errcode = '42501', hint = 'account_closed';
    end if;
    if existing.auth_user_id is not null then
      raise exception 'This email already has a Flux account. Sign in with that account instead.'
        using errcode = 'P0001', hint = 'email_taken';
    end if;
    if not private.login_email_is_checked(login_id) then
      raise exception 'Confirm your email address first (check your inbox), then sign in again.'
        using errcode = 'P0001', hint = 'email_not_confirmed';
    end if;

    update public.users
    set auth_user_id = login_id,
        phone = coalesce(users.phone, clean_phone)
    where users.id = existing.id;
    new_id := existing.id;
    perform private.log_customer_activity(new_id, 'linked_account',
      'Signed up on the website and was linked to their existing customer record');
  else
    insert into public.users (auth_user_id, full_name, email, phone, status, verification_status)
    values (login_id, clean_name, login_email, clean_phone, 'active', 'unverified')
    returning users.id into new_id;
    perform private.log_customer_activity(new_id, 'signed_up', 'Signed up on the website');
  end if;

  insert into public.website_accounts (user_id, sign_in_method)
  values (new_id, provider)
  on conflict (user_id) do nothing;

  return public.site_my_profile();
end;
$$;

-- Changes the customer's own details. Changing the licence or date of
-- birth after it was checked means it has to be checked again.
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
  clean_licence text := nullif(upper(btrim(coalesce(site_update_my_profile.licence_number, ''))), '');
  licence_changed boolean;
  next_status text;
begin
  if char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'Enter your full name (2 to 120 characters).' using errcode = 'P0001';
  end if;
  if clean_licence is not null and clean_licence !~ '^[A-Z0-9 -]{4,20}$' then
    raise exception 'Enter the licence number as it is on the card (4 to 20 letters or digits).'
      using errcode = 'P0001';
  end if;
  if site_update_my_profile.licence_expiry is not null and site_update_my_profile.licence_expiry < current_date then
    raise exception 'This licence has expired. Add your current licence.' using errcode = 'P0001';
  end if;
  if site_update_my_profile.date_of_birth is not null
    and site_update_my_profile.date_of_birth > current_date - interval '16 years' then
    raise exception 'Check your date of birth.' using errcode = 'P0001';
  end if;

  licence_changed :=
    clean_licence is distinct from customer.licence_number
    or site_update_my_profile.licence_state is distinct from customer.licence_state
    or site_update_my_profile.licence_expiry is distinct from customer.licence_expiry
    or site_update_my_profile.date_of_birth is distinct from customer.date_of_birth;

  next_status := customer.verification_status;
  if licence_changed and customer.verification_status = 'verified' then
    next_status := 'unverified';
  end if;

  update public.users
  set full_name = clean_name,
      phone = nullif(btrim(coalesce(site_update_my_profile.phone, '')), ''),
      city = nullif(btrim(coalesce(site_update_my_profile.city, '')), ''),
      date_of_birth = site_update_my_profile.date_of_birth,
      licence_number = clean_licence,
      licence_state = site_update_my_profile.licence_state,
      licence_expiry = site_update_my_profile.licence_expiry,
      verification_status = next_status
  where users.id = customer.id;

  if next_status <> customer.verification_status then
    perform private.log_customer_activity(customer.id, 'profile_updated',
      'Changed their licence details, so their licence has to be checked again');
  else
    perform private.log_customer_activity(customer.id, 'profile_updated', 'Updated their details');
  end if;

  return public.site_my_profile();
end;
$$;

-- Asks Flux to check the customer's licence (or passport / ID).
-- The files are uploaded next, with site_add_verification_file().
create or replace function public.site_submit_verification(document_type text, document_number text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  clean_number text := upper(btrim(coalesce(site_submit_verification.document_number, '')));
  new_id uuid;
begin
  if customer.verification_status = 'verified' then
    raise exception 'Your licence is already checked.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.verification_requests as request
    where request.user_id = customer.id and request.status = 'pending'
  ) then
    raise exception 'You already have a request waiting to be checked.' using errcode = 'P0001';
  end if;
  if site_submit_verification.document_type not in ('driving_license', 'passport', 'national_id') then
    raise exception 'Pick a document type.' using errcode = 'P0001';
  end if;
  if char_length(clean_number) < 3 or char_length(clean_number) > 40 then
    raise exception 'Enter the document number (3 to 40 characters).' using errcode = 'P0001';
  end if;

  insert into public.verification_requests (user_id, document_type, document_number, status)
  values (customer.id, site_submit_verification.document_type, clean_number, 'pending')
  returning verification_requests.id into new_id;

  perform private.log_customer_activity(customer.id, 'verification_submitted',
    'Sent a ' || replace(site_submit_verification.document_type, '_', ' ') || ' to be checked');
  perform private.notify_admins_with('verification.review', 'website_verification',
    'New verification request: ' || customer.full_name,
    customer.full_name || ' sent their ' || replace(site_submit_verification.document_type, '_', ' ')
      || ' to be checked on the website.',
    about_user => customer.id);

  return new_id;
end;
$$;

-- Lists a file the customer uploaded for their pending request. The
-- file must already be in Storage at <customer id>/<request id>/...
-- (the storage rule below lets them upload only there).
create or replace function public.site_add_verification_file(
  request uuid,
  storage_path text,
  file_name text,
  content_type text,
  size_bytes integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  new_id uuid;
begin
  if not exists (
    select 1 from public.verification_requests as pending
    where pending.id = site_add_verification_file.request
      and pending.user_id = customer.id
      and pending.status = 'pending'
  ) then
    raise exception 'Files can only be added to your request while it is waiting to be checked.'
      using errcode = 'P0001';
  end if;

  -- check_verification_document() checks the folder, the type, the
  -- size, the number of files and that the file really was uploaded.
  insert into public.verification_documents (request_id, storage_path, file_name, content_type, size_bytes)
  values (site_add_verification_file.request, site_add_verification_file.storage_path,
          left(site_add_verification_file.file_name, 255), site_add_verification_file.content_type,
          site_add_verification_file.size_bytes)
  returning verification_documents.id into new_id;

  perform private.log_customer_activity(customer.id, 'document_uploaded',
    'Uploaded ' || left(site_add_verification_file.file_name, 200));
  return new_id;
end;
$$;

-- May the signed-in customer upload a file with this name? Only into
-- <their id>/<their pending request id>/..., and only while their
-- account is active. (security definer: customers can't read
-- verification_requests themselves.)
create or replace function private.can_upload_verification_file(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  folders text[] := storage.foldername(object_name);
  customer_id uuid := private.my_active_customer_id();
begin
  if customer_id is null or cardinality(folders) <> 2 then
    return false;
  end if;
  return folders[1] = customer_id::text
    and exists (
      select 1 from public.verification_requests as request
      where request.id::text = folders[2]
        and request.user_id = customer_id
        and request.status = 'pending'
    );
end;
$$;

revoke all on function private.can_upload_verification_file(text) from public;
grant execute on function private.can_upload_verification_file(text) to authenticated;

create policy "Customers can upload files for their own pending request"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-documents'
  and (select private.can_upload_verification_file(name))
);

-- ---------------------------------------------------------------------
-- 8. Bookings
-- ---------------------------------------------------------------------

-- Books a car. The booking starts as 'pending': an admin confirms it.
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
  select * into settings from public.rental_settings;

  if customer.verification_status <> 'verified' then
    raise exception 'Your licence has to be checked before you can book. Send it from your account page.'
      using errcode = 'P0001', hint = 'not_verified';
  end if;
  if customer.licence_number is null or customer.licence_expiry is null or customer.date_of_birth is null then
    raise exception 'Add your licence details and date of birth on your account page first.'
      using errcode = 'P0001', hint = 'missing_licence';
  end if;

  -- Checks the car, branches and dates, and works out the price.
  quote := public.site_quote(target_car_id, pickup_branch, return_branch, pickup, return_by);
  if not (quote ->> 'can_book')::boolean then
    raise exception '%', quote -> 'problems' ->> 0 using errcode = 'P0001';
  end if;

  driver_age := extract(year from age((pickup at time zone 'Australia/Sydney')::date, customer.date_of_birth))::int;
  if driver_age < settings.minimum_driver_age then
    raise exception 'Drivers must be at least % years old at pickup.', settings.minimum_driver_age
      using errcode = 'P0001';
  end if;
  if customer.licence_expiry < (return_by at time zone 'Australia/Sydney')::date then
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
    'Asked to book ' || car_name || ', ' || private.sydney_text(pickup) || ' to '
      || private.sydney_text(return_by) || ' (' || new_booking.booking_number || ')',
    new_booking.id);
  perform private.notify_admins_with('bookings.write', 'website_booking',
    'Booking request ' || new_booking.booking_number || ': ' || car_name,
    customer.full_name || ' asked on the website to book ' || car_name || ' from '
      || private.sydney_text(pickup) || ' to ' || private.sydney_text(return_by)
      || ' (Sydney time). Confirm or cancel it.',
    about_booking => new_booking.id);

  return jsonb_build_object('id', new_booking.id, 'booking_number', new_booking.booking_number);
end;
$$;

-- One booking as the customer sees it (used by the list and the page).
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
        'issued_at', invoice.issued_at, 'total', invoice.total, 'gst_amount', invoice.gst_amount,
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

revoke all on function private.site_booking_json(uuid, boolean) from public;

create or replace function public.site_my_bookings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  return coalesce((
    select jsonb_agg(private.site_booking_json(booking.id, false) order by booking.pickup_at desc)
    from public.bookings as booking
    where booking.user_id = customer.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_my_booking(target_booking_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  if not exists (
    select 1 from public.bookings as booking
    where booking.id = target_booking_id and booking.user_id = customer.id
  ) then
    return null;
  end if;
  return private.site_booking_json(target_booking_id, true);
end;
$$;

-- One of the customer's invoices, for printing.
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
    'business_abn', invoice.business_abn, 'business_address', invoice.business_address,
    'customer_name', invoice.customer_name, 'customer_email', invoice.customer_email,
    'lines', invoice.lines, 'total', invoice.total, 'gst_rate', invoice.gst_rate,
    'gst_amount', invoice.gst_amount, 'amount_paid', invoice.amount_paid,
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

-- Cancels one of the customer's bookings before pickup. Accounts on
-- hold may still cancel.
create or replace function public.site_cancel_my_booking(target_booking_id uuid, reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
  booking public.bookings;
  clean_reason text := btrim(coalesce(site_cancel_my_booking.reason, ''));
begin
  select * into booking from public.bookings as mine
  where mine.id = target_booking_id and mine.user_id = customer.id
  for update;

  if booking.id is null then
    raise exception 'Booking not found.' using errcode = 'P0001';
  end if;
  if booking.status not in ('pending', 'confirmed') or booking.pickup_at <= now() then
    raise exception 'This booking can''t be cancelled on the website any more. Call the branch.'
      using errcode = 'P0001';
  end if;
  if char_length(clean_reason) < 3 or char_length(clean_reason) > 300 then
    raise exception 'Tell us why you are cancelling (3 to 300 characters).' using errcode = 'P0001';
  end if;

  update public.bookings
  set status = 'cancelled',
      cancel_reason = 'Cancelled by the customer on the website: ' || clean_reason,
      cancelled_at = now()
  where bookings.id = booking.id;

  perform private.log_customer_activity(customer.id, 'booking_cancelled',
    'Cancelled ' || booking.booking_number || ': ' || clean_reason, booking.id);
  perform private.notify_admins_with('bookings.write', 'website_booking',
    'Booking ' || booking.booking_number || ' cancelled by the customer',
    customer.full_name || ' cancelled booking ' || booking.booking_number || ' on the website. Reason: '
      || clean_reason,
    about_booking => booking.id);

  return private.site_booking_json(booking.id, true);
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Complaints and questions
-- ---------------------------------------------------------------------
create or replace function public.site_raise_complaint(target_booking_id uuid, title text, description text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  booking public.bookings;
  clean_title text := btrim(coalesce(site_raise_complaint.title, ''));
  clean_description text := btrim(coalesce(site_raise_complaint.description, ''));
  new_id uuid;
begin
  select * into booking from public.bookings as mine
  where mine.id = target_booking_id and mine.user_id = customer.id;
  if booking.id is null then
    raise exception 'Pick one of your bookings.' using errcode = 'P0001';
  end if;
  if char_length(clean_title) < 3 or char_length(clean_title) > 150 then
    raise exception 'Give the complaint a short title (3 to 150 characters).' using errcode = 'P0001';
  end if;
  if char_length(clean_description) < 10 or char_length(clean_description) > 3000 then
    raise exception 'Tell us what happened (10 to 3000 characters).' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.complaints as complaint
    where complaint.user_id = customer.id and complaint.status in ('open', 'in_progress')
      and complaint.deleted_at is null
  ) >= 5 then
    raise exception 'You have 5 open complaints. Wait for an answer before raising another.'
      using errcode = 'P0001';
  end if;

  insert into public.complaints (car_id, user_id, booking_id, title, description, priority, status)
  values (booking.car_id, customer.id, booking.id, clean_title, clean_description, 'medium', 'open')
  returning complaints.id into new_id;

  perform private.log_customer_activity(customer.id, 'complaint_raised',
    'Complained about ' || booking.booking_number || ': ' || clean_title, booking.id);
  perform private.notify_admins_with('complaints.assign', 'website_complaint',
    'New complaint: ' || clean_title,
    customer.full_name || ' raised a complaint about booking ' || booking.booking_number
      || ' on the website. Assign it to someone.',
    about_complaint => new_id);

  return new_id;
end;
$$;

create or replace function public.site_my_complaints()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', complaint.id,
      'title', complaint.title,
      'description', complaint.description,
      'status', complaint.status,
      'resolution_note', complaint.resolution_note,
      'resolved_at', complaint.resolved_at,
      'created_at', complaint.created_at,
      'car', jsonb_build_object('make', car.make, 'model', car.model),
      'booking_number', booking.booking_number
    ) order by complaint.created_at desc)
    from public.complaints as complaint
    join public.cars as car on car.id = complaint.car_id
    left join public.bookings as booking on booking.id = complaint.booking_id
    where complaint.user_id = customer.id and complaint.deleted_at is null
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_ask_question(target_car_id uuid, subject text, message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  clean_subject text := btrim(coalesce(site_ask_question.subject, ''));
  clean_message text := btrim(coalesce(site_ask_question.message, ''));
  new_id uuid;
begin
  if target_car_id is not null and not private.car_is_on_website(target_car_id) then
    raise exception 'This car isn''t on the website any more.' using errcode = 'P0001';
  end if;
  if char_length(clean_subject) < 3 or char_length(clean_subject) > 150 then
    raise exception 'Give your question a short subject (3 to 150 characters).' using errcode = 'P0001';
  end if;
  if char_length(clean_message) < 5 or char_length(clean_message) > 3000 then
    raise exception 'Write your question (5 to 3000 characters).' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.car_queries as query
    where query.user_id = customer.id and query.status = 'open' and query.deleted_at is null
  ) >= 5 then
    raise exception 'You have 5 questions waiting for an answer. Wait for those first.'
      using errcode = 'P0001';
  end if;

  insert into public.car_queries (car_id, user_id, subject, message, status)
  values (target_car_id, customer.id, clean_subject, clean_message, 'open')
  returning car_queries.id into new_id;

  perform private.log_customer_activity(customer.id, 'question_asked', 'Asked: ' || clean_subject);
  perform private.notify_admins_with('queries.write', 'website_question',
    'New question: ' || clean_subject,
    customer.full_name || ' asked a question on the website. Answer it under Cars → Queries.',
    about_query => new_id);

  return new_id;
end;
$$;

create or replace function public.site_my_questions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', query.id,
      'subject', query.subject,
      'message', query.message,
      'status', query.status,
      'answer', query.answer,
      'answered_at', query.answered_at,
      'created_at', query.created_at,
      'car', case when car.id is null then null
                  else jsonb_build_object('id', car.id, 'make', car.make, 'model', car.model) end
    ) order by query.created_at desc)
    from public.car_queries as query
    left join public.cars as car on car.id = query.car_id
    where query.user_id = customer.id and query.deleted_at is null
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Inbox and fines
-- ---------------------------------------------------------------------

-- Messages sent to all customers or to this customer, newest first.
create or replace function public.site_my_inbox()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
  read_at timestamptz;
begin
  select account.inbox_read_at into read_at
  from public.website_accounts as account where account.user_id = customer.id;

  return coalesce((
    select jsonb_agg(item order by (item ->> 'sent_at') desc)
    from (
      select jsonb_build_object(
        'id', message.id,
        'title', message.title,
        'body', message.body,
        'sent_at', message.sent_at,
        'is_new', read_at is null or message.sent_at > read_at
      ) as item
      from public.notifications as message
      where message.status = 'sent'
        and message.deleted_at is null
        and message.sent_at is not null
        and (message.audience = 'all_users'
             or (message.audience = 'single_user' and message.user_id = customer.id))
      order by message.sent_at desc
      limit 50
    ) as latest
  ), '[]'::jsonb);
end;
$$;

create or replace function public.site_mark_inbox_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  insert into public.website_accounts (user_id, inbox_read_at)
  values (customer.id, now())
  on conflict (user_id) do update set inbox_read_at = now();
end;
$$;

create or replace function public.site_my_fines()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', fine.id,
      'offence_at', fine.offence_at,
      'offence_type', fine.offence_type,
      'issuer', fine.issuer,
      'notice_number', fine.notice_number,
      'amount', fine.amount,
      'due_date', fine.due_date,
      'status', fine.status,
      'booking_id', booking.id,
      'booking_number', booking.booking_number,
      'car', jsonb_build_object('make', car.make, 'model', car.model, 'plate_number', car.plate_number)
    ) order by fine.offence_at desc)
    from public.traffic_fines as fine
    join public.cars as car on car.id = fine.car_id
    left join public.bookings as booking on booking.id = fine.booking_id
    where fine.user_id = customer.id and fine.status <> 'cancelled'
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------
-- 11. Who may call what
--     Anyone (signed in or not): the catalog and prices.
--     Signed-in people: everything else (each function checks that
--     they are a customer, and their account status).
-- ---------------------------------------------------------------------
revoke all on function public.site_branches() from public;
revoke all on function public.site_cars(uuid, text, text, integer, numeric, timestamptz, timestamptz, text) from public;
revoke all on function public.site_car(uuid) from public;
revoke all on function public.site_quote(uuid, uuid, uuid, timestamptz, timestamptz) from public;
revoke all on function public.site_rental_terms() from public;
grant execute on function public.site_branches() to anon, authenticated;
grant execute on function public.site_cars(uuid, text, text, integer, numeric, timestamptz, timestamptz, text) to anon, authenticated;
grant execute on function public.site_car(uuid) to anon, authenticated;
grant execute on function public.site_quote(uuid, uuid, uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.site_rental_terms() to anon, authenticated;

revoke all on function public.site_my_profile() from public, anon;
revoke all on function public.site_start_customer_account(text, text) from public, anon;
revoke all on function public.site_update_my_profile(text, text, text, date, text, text, date) from public, anon;
revoke all on function public.site_submit_verification(text, text) from public, anon;
revoke all on function public.site_add_verification_file(uuid, text, text, text, integer) from public, anon;
revoke all on function public.site_book_car(uuid, uuid, uuid, timestamptz, timestamptz, text, text, text) from public, anon;
revoke all on function public.site_my_bookings() from public, anon;
revoke all on function public.site_my_booking(uuid) from public, anon;
revoke all on function public.site_my_invoice(uuid) from public, anon;
revoke all on function public.site_cancel_my_booking(uuid, text) from public, anon;
revoke all on function public.site_raise_complaint(uuid, text, text) from public, anon;
revoke all on function public.site_my_complaints() from public, anon;
revoke all on function public.site_ask_question(uuid, text, text) from public, anon;
revoke all on function public.site_my_questions() from public, anon;
revoke all on function public.site_my_inbox() from public, anon;
revoke all on function public.site_mark_inbox_read() from public, anon;
revoke all on function public.site_my_fines() from public, anon;

grant execute on function public.site_my_profile() to authenticated;
grant execute on function public.site_start_customer_account(text, text) to authenticated;
grant execute on function public.site_update_my_profile(text, text, text, date, text, text, date) to authenticated;
grant execute on function public.site_submit_verification(text, text) to authenticated;
grant execute on function public.site_add_verification_file(uuid, text, text, text, integer) to authenticated;
grant execute on function public.site_book_car(uuid, uuid, uuid, timestamptz, timestamptz, text, text, text) to authenticated;
grant execute on function public.site_my_bookings() to authenticated;
grant execute on function public.site_my_booking(uuid) to authenticated;
grant execute on function public.site_my_invoice(uuid) to authenticated;
grant execute on function public.site_cancel_my_booking(uuid, text) to authenticated;
grant execute on function public.site_raise_complaint(uuid, text, text) to authenticated;
grant execute on function public.site_my_complaints() to authenticated;
grant execute on function public.site_ask_question(uuid, text, text) to authenticated;
grant execute on function public.site_my_questions() to authenticated;
grant execute on function public.site_my_inbox() to authenticated;
grant execute on function public.site_mark_inbox_read() to authenticated;
grant execute on function public.site_my_fines() to authenticated;
