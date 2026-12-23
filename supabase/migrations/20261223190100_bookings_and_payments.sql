-- =====================================================================
-- Bookings (rentals) and the payments made for them.
--
-- The database does the work that must be right every time, so the
-- admin panel, the customer app and the website all get it for free:
--   * A booking gets a number like BK-000123.
--   * The price is worked out here: price per day (taken from the car
--     when the booking is made) x number of days, minus any discount.
--   * The same car can't be booked twice for overlapping times.
--   * Picking up a car marks it "in use"; returning it marks it
--     "available" again and saves the odometer reading.
--   * Completed, cancelled and no-show bookings are final.
-- Bookings and payments are never deleted: cancel a booking instead,
-- and record a refund as its own payment.
-- =====================================================================

-- Lets the "no overlapping bookings" rule below compare car ids.
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------
-- bookings
-- ---------------------------------------------------------------------
create sequence public.booking_number_seq;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text not null
    default 'BK-' || lpad(nextval('public.booking_number_seq')::text, 6, '0'),
  -- The customer (a row in public.users).
  user_id uuid not null references public.users (id) on delete restrict,
  car_id uuid not null references public.cars (id) on delete restrict,
  pickup_branch_id uuid not null references public.branches (id) on delete restrict,
  return_branch_id uuid not null references public.branches (id) on delete restrict,
  pickup_at timestamptz not null,
  return_at timestamptz not null,
  status text not null default 'confirmed',
  -- Filled in by the database (see private.price_booking below).
  daily_rate numeric(10, 2) not null,
  rental_days integer not null,
  discount_amount numeric(10, 2) not null default 0,
  total_amount numeric(10, 2) not null,
  -- Held on the customer's card or paid in cash, returned after the rental.
  deposit_amount numeric(10, 2) not null default 0,
  odometer_out integer,
  odometer_in integer,
  notes text,
  cancel_reason text,
  -- Filled in by the database when the status changes.
  picked_up_at timestamptz,
  returned_at timestamptz,
  cancelled_at timestamptz,
  -- The admin who made the booking; null when the customer booked online.
  -- Filled in by the database.
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_booking_number_key unique (booking_number),
  constraint bookings_dates_order check (return_at > pickup_at),
  constraint bookings_status_check
    check (status in ('pending', 'confirmed', 'active', 'completed', 'cancelled', 'no_show')),
  constraint bookings_daily_rate_range check (daily_rate between 0 and 10000),
  constraint bookings_rental_days_range check (rental_days between 1 and 365),
  constraint bookings_discount_range check (discount_amount >= 0),
  constraint bookings_total_not_negative check (total_amount >= 0),
  constraint bookings_deposit_range check (deposit_amount between 0 and 100000),
  constraint bookings_odometer_out_range check (odometer_out is null or odometer_out between 0 and 2000000),
  constraint bookings_odometer_in_after_out
    check (odometer_in is null or odometer_out is null or odometer_in >= odometer_out),
  constraint bookings_notes_length check (notes is null or char_length(notes) <= 2000),
  constraint bookings_cancel_needs_reason
    check (status <> 'cancelled' or (cancel_reason is not null and char_length(cancel_reason) > 0)),
  -- One car, one booking at a time. Only bookings that still hold the
  -- car count; cancelled, completed and no-show bookings don't.
  constraint bookings_no_double_booking exclude using gist (
    car_id with =,
    tstzrange(pickup_at, return_at) with &&
  ) where (status in ('pending', 'confirmed', 'active'))
);

alter sequence public.booking_number_seq owned by public.bookings.booking_number;

create index bookings_user_id_idx on public.bookings (user_id);
create index bookings_car_id_idx on public.bookings (car_id);
create index bookings_pickup_branch_id_idx on public.bookings (pickup_branch_id);
create index bookings_return_branch_id_idx on public.bookings (return_branch_id);
create index bookings_status_pickup_idx on public.bookings (status, pickup_at);
create index bookings_return_at_idx on public.bookings (return_at);
create index bookings_created_by_idx on public.bookings (created_by);

create trigger bookings_set_updated_at
before update on public.bookings
for each row execute function private.set_updated_at();

create trigger bookings_audit after insert or update or delete on public.bookings
for each row execute function private.log_row_change();

-- Work out the price, and check the car and branches can take a booking.
-- Runs before every insert, and before updates that change the car,
-- dates, price or discount.
-- security definer: it must read the car's price and status even for
-- admins who can't open the Cars page.
create or replace function private.price_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  car_status text;
  car_daily_rate numeric(10, 2);
  pickup_branch_active boolean;
  return_branch_active boolean;
begin
  select car.status, car.daily_rate into car_status, car_daily_rate
  from public.cars as car
  where car.id = new.car_id;

  if tg_op = 'INSERT' or new.car_id is distinct from old.car_id then
    if car_status = 'inactive' then
      raise exception 'This car is inactive and can''t be booked.';
    end if;
  end if;

  if tg_op = 'INSERT' then
    -- The signed-in admin, or null for a customer booking online.
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));

    select branch.is_active into pickup_branch_active
    from public.branches as branch where branch.id = new.pickup_branch_id;
    select branch.is_active into return_branch_active
    from public.branches as branch where branch.id = new.return_branch_id;
    if pickup_branch_active is not true or return_branch_active is not true then
      raise exception 'Pick an open branch for pickup and return.';
    end if;
  end if;

  -- The price per day is copied from the car when the booking is made
  -- (or the car is changed), so later price changes don't affect it.
  -- Admins may set their own price per day instead.
  if new.daily_rate is null then
    new.daily_rate := car_daily_rate;
  elsif tg_op = 'UPDATE' and new.car_id is distinct from old.car_id
    and new.daily_rate = old.daily_rate then
    new.daily_rate := car_daily_rate;
  end if;

  -- Every started day counts: 25 hours is 2 days.
  new.rental_days := greatest(1, ceil(extract(epoch from (new.return_at - new.pickup_at)) / 86400))::int;
  new.total_amount := new.daily_rate * new.rental_days - new.discount_amount;

  if new.total_amount < 0 then
    raise exception 'The discount can''t be more than the rental price.';
  end if;

  return new;
end;
$$;

revoke all on function private.price_booking() from public;

create trigger bookings_price
before insert or update of car_id, pickup_at, return_at, daily_rate, discount_amount
on public.bookings
for each row execute function private.price_booking();

-- Stamp the pickup / return / cancel time, and stop finished bookings
-- from changing status again.
create or replace function private.stamp_booking_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if old.status in ('completed', 'cancelled', 'no_show') then
    raise exception 'This booking is % and can''t change any more.', replace(old.status, '_', ' ');
  end if;

  if new.status = 'active' and new.picked_up_at is null then
    new.picked_up_at := now();
  end if;
  if new.status = 'completed' and new.returned_at is null then
    new.returned_at := now();
  end if;
  if new.status = 'cancelled' then
    new.cancelled_at := now();
  end if;

  return new;
end;
$$;

revoke all on function private.stamp_booking_status() from public;

create trigger bookings_stamp_status
before update of status on public.bookings
for each row execute function private.stamp_booking_status();

-- Keep the car's status in step with its rental:
--   picked up -> car "in use";  returned -> car "available" + odometer.
-- security definer: support staff can run rentals without cars.write.
create or replace function private.sync_car_with_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return null;
  end if;

  if new.status = 'active' then
    update public.cars
    set status = 'in_use'
    where id = new.car_id and status in ('available', 'in_use');
  end if;

  if new.status = 'completed' then
    update public.cars
    set status = 'available'
    where id = new.car_id and status = 'in_use';

    if new.odometer_in is not null then
      update public.cars
      set odometer_km = greatest(odometer_km, new.odometer_in)
      where id = new.car_id;
    end if;
  end if;

  return null;
end;
$$;

revoke all on function private.sync_car_with_booking() from public;

create trigger bookings_sync_car
after update of status on public.bookings
for each row execute function private.sync_car_with_booking();

alter table public.bookings enable row level security;

create policy "Admins with bookings.read can view bookings"
on public.bookings for select
to authenticated
using ((select private.has_permission('bookings.read')));

create policy "Admins with bookings.write can create bookings"
on public.bookings for insert
to authenticated
with check ((select private.has_permission('bookings.write')));

create policy "Admins with bookings.write can edit bookings"
on public.bookings for update
to authenticated
using ((select private.has_permission('bookings.write')))
with check ((select private.has_permission('bookings.write')));

-- No delete policy: bookings are kept for the records. Cancel instead.

revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;
-- Only these columns can be written from outside. The number, price,
-- days, timestamps and created_by are set by the database.
grant insert (user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at,
  status, daily_rate, discount_amount, deposit_amount, odometer_out, notes)
  on public.bookings to authenticated;
grant update (car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status,
  daily_rate, discount_amount, deposit_amount, odometer_out, odometer_in, notes, cancel_reason)
  on public.bookings to authenticated;
grant usage on sequence public.booking_number_seq to authenticated;

-- ---------------------------------------------------------------------
-- payments: money in (rental, deposit, extra charges) and out (refunds).
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  kind text not null,
  method text not null,
  amount numeric(10, 2) not null,
  status text not null default 'paid',
  -- The card terminal or bank reference, to find it again later.
  reference text,
  note text,
  -- Filled in by the database when the status becomes 'paid'.
  paid_at timestamptz,
  -- The admin who recorded it; null when it came from the payment provider.
  -- Filled in by the database.
  recorded_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_kind_check check (kind in ('rental', 'deposit', 'extra_charge', 'refund')),
  constraint payments_method_check check (method in ('card', 'cash', 'bank_transfer')),
  constraint payments_amount_range check (amount > 0 and amount <= 100000),
  constraint payments_status_check check (status in ('pending', 'paid', 'failed')),
  constraint payments_reference_length check (reference is null or char_length(reference) <= 100),
  constraint payments_note_length check (note is null or char_length(note) <= 500)
);

create index payments_booking_id_idx on public.payments (booking_id);
create index payments_status_paid_at_idx on public.payments (status, paid_at desc);
create index payments_created_at_idx on public.payments (created_at desc);
create index payments_recorded_by_idx on public.payments (recorded_by);

create trigger payments_set_updated_at
before update on public.payments
for each row execute function private.set_updated_at();

create trigger payments_audit after insert or update or delete on public.payments
for each row execute function private.log_row_change();

-- security definer: it looks up the signed-in admin in public.admins.
create or replace function private.stamp_payment_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.recorded_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  end if;
  if new.status = 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;
  if tg_op = 'UPDATE' and old.status = 'paid' and new.status <> 'paid' then
    raise exception 'A paid payment can''t be changed. Record a refund instead.';
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_payment_paid() from public;

create trigger payments_stamp_paid
before insert or update of status on public.payments
for each row execute function private.stamp_payment_paid();

alter table public.payments enable row level security;

create policy "Admins with payments.read can view payments"
on public.payments for select
to authenticated
using ((select private.has_permission('payments.read')));

create policy "Admins with payments.write can record payments"
on public.payments for insert
to authenticated
with check ((select private.has_permission('payments.write')));

create policy "Admins with payments.write can update payments"
on public.payments for update
to authenticated
using ((select private.has_permission('payments.write')))
with check ((select private.has_permission('payments.write')));

-- No delete policy: payments are financial records.

revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
grant insert (booking_id, kind, method, amount, status, reference, note)
  on public.payments to authenticated;
grant update (status, reference, note) on public.payments to authenticated;

-- ---------------------------------------------------------------------
-- Dashboard: money taken per day for the last 30 days (paid payments;
-- refunds count as negative).
-- ---------------------------------------------------------------------
create view public.dashboard_daily_revenue
with (security_invoker = true)
as
select
  calendar.day::date as day,
  coalesce(sum(
    case when payment.kind = 'refund' then -payment.amount else payment.amount end
  ), 0)::numeric(12, 2) as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.payments as payment
  on payment.status = 'paid'
  and payment.paid_at >= calendar.day
  and payment.paid_at < calendar.day + interval '1 day'
group by calendar.day
order by calendar.day;

revoke all on public.dashboard_daily_revenue from anon, authenticated;
grant select on public.dashboard_daily_revenue to authenticated;
