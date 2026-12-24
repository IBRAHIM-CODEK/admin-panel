-- =====================================================================
-- Reports and analytics.
--
-- The Reports and Analytics pages ask the database for totals instead
-- of downloading every payment and booking. Each function here:
--   - needs the reports.read permission (checked first),
--   - adds up rows the admin might not be able to list one by one
--     (security definer), but only ever returns totals,
--   - takes a date range (both days included) in Sydney time, the
--     business's time zone, and refuses ranges over 3 years.
--
-- Money rules (the same as the Payments page):
--   - money in   = paid payments that brought money in (rental,
--                  deposit, extra charge), not those paid from the
--                  deposit (that money was counted when the deposit
--                  came in),
--   - refunds    = paid refunds (deposits given back included),
--   - net        = money in - refunds,
--   - GST        = from issued tax invoices (void ones don't count).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Stop with a clear message if the admin can't see reports or the
-- range makes no sense.
create or replace function private.check_report_request(from_date date, to_date date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.has_permission('reports.read') then
    raise exception 'You can''t see reports.' using errcode = '42501';
  end if;
  if from_date is null or to_date is null then
    raise exception 'Pick a start and end date.' using errcode = '22023';
  end if;
  if to_date < from_date then
    raise exception 'The end date is before the start date.' using errcode = '22023';
  end if;
  if to_date - from_date > 366 * 3 then
    raise exception 'Pick 3 years or less.' using errcode = '22023';
  end if;
end;
$$;

-- The first moment of a Sydney day, e.g. 2026-12-01 -> 2026-11-30 13:00 UTC.
create or replace function private.sydney_day_start(day date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (day::timestamp) at time zone 'Australia/Sydney';
$$;

revoke all on function private.check_report_request(date, date) from public, anon, authenticated;
revoke all on function private.sydney_day_start(date) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Money and bookings for a period, in one row.
-- ---------------------------------------------------------------------
create or replace function public.report_finance_summary(from_date date, to_date date)
returns table (
  money_in numeric,
  rental_paid numeric,
  deposits_taken numeric,
  extra_charges_paid numeric,
  refunds numeric,
  net numeric,
  invoiced numeric,
  gst numeric,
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
  period_start timestamptz := private.sydney_day_start(from_date);
  period_end timestamptz := private.sydney_day_start(to_date + 1);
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
      coalesce(sum(invoice.gst_amount), 0) as gst,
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
    money.money_in::numeric(12, 2),
    money.rental_paid::numeric(12, 2),
    money.deposits_taken::numeric(12, 2),
    money.extra_charges_paid::numeric(12, 2),
    money.refunds::numeric(12, 2),
    (money.money_in - money.refunds)::numeric(12, 2),
    invoice_totals.invoiced::numeric(12, 2),
    invoice_totals.gst::numeric(12, 2),
    invoice_totals.issued,
    charge_totals.raised::numeric(12, 2),
    charge_totals.waived::numeric(12, 2),
    fine_totals.total::numeric(12, 2),
    fine_totals.how_many,
    booking_totals.how_many,
    booking_totals.value::numeric(12, 2),
    booking_totals.cancelled
  from money, invoice_totals, charge_totals, fine_totals, booking_totals;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. The same money, split by the branch the car was picked up from.
-- ---------------------------------------------------------------------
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
  period_start timestamptz := private.sydney_day_start(from_date);
  period_end timestamptz := private.sydney_day_start(to_date + 1);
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
    coalesce(booking_totals.value, 0)::numeric(12, 2),
    coalesce(money.money_in, 0)::numeric(12, 2),
    coalesce(money.refunds, 0)::numeric(12, 2),
    (coalesce(money.money_in, 0) - coalesce(money.refunds, 0))::numeric(12, 2)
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

-- ---------------------------------------------------------------------
-- 3. How busy each car was: the share of the period it was out on a
--    rental (from handover to return; a car still out counts up to now).
-- ---------------------------------------------------------------------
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
  period_start timestamptz := private.sydney_day_start(from_date);
  period_end timestamptz := private.sydney_day_start(to_date + 1);
  -- Days the car could have been rented: the whole period, or up to
  -- today when the period isn't over yet.
  usable_end timestamptz := least(private.sydney_day_start(to_date + 1), now());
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
    coalesce(per_car.value, 0)::numeric(12, 2)
  from public.cars as car
  cross join usable
  left join per_car on per_car.id = car.id
  left join public.branches as branch on branch.id = car.branch_id
  -- Archived cars only show if they were rented in the period.
  where car.deleted_at is null or per_car.id is not null
  order by 9 desc, car.plate_number;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Growth over time: one row per day, week or month.
-- ---------------------------------------------------------------------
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
  -- The Sydney day each thing happened on, cut to its period.
  customers as (
    select date_trunc(period_size, (person.created_at at time zone 'Australia/Sydney'))::date as start_day,
      count(*)::integer as how_many
    from public.users as person
    where person.created_at >= private.sydney_day_start(from_date)
      and person.created_at < private.sydney_day_start(to_date + 1)
    group by 1
  ),
  booking_counts as (
    select date_trunc(period_size, (booking.created_at at time zone 'Australia/Sydney'))::date as start_day,
      count(*)::integer as made,
      count(*) filter (where booking.status in ('cancelled', 'no_show'))::integer as cancelled
    from public.bookings as booking
    where booking.created_at >= private.sydney_day_start(from_date)
      and booking.created_at < private.sydney_day_start(to_date + 1)
    group by 1
  ),
  money as (
    select date_trunc(period_size, (payment.paid_at at time zone 'Australia/Sydney'))::date as start_day,
      sum(payment.amount) filter (where payment.kind <> 'refund' and payment.method <> 'deposit') as money_in,
      sum(payment.amount) filter (where payment.kind = 'refund') as refunds
    from public.payments as payment
    where payment.status = 'paid'
      and payment.paid_at >= private.sydney_day_start(from_date)
      and payment.paid_at < private.sydney_day_start(to_date + 1)
    group by 1
  ),
  complaint_counts as (
    select date_trunc(period_size, (complaint.created_at at time zone 'Australia/Sydney'))::date as start_day,
      count(*)::integer as how_many
    from public.complaints as complaint
    where complaint.created_at >= private.sydney_day_start(from_date)
      and complaint.created_at < private.sydney_day_start(to_date + 1)
    group by 1
  )
  select
    periods.start_day,
    coalesce(customers.how_many, 0),
    coalesce(booking_counts.made, 0),
    coalesce(booking_counts.cancelled, 0),
    coalesce(money.money_in, 0)::numeric(12, 2),
    coalesce(money.refunds, 0)::numeric(12, 2),
    (coalesce(money.money_in, 0) - coalesce(money.refunds, 0))::numeric(12, 2),
    coalesce(complaint_counts.how_many, 0)
  from periods
  left join customers on customers.start_day = periods.start_day
  left join booking_counts on booking_counts.start_day = periods.start_day
  left join money on money.start_day = periods.start_day
  left join complaint_counts on complaint_counts.start_day = periods.start_day
  order by periods.start_day;
end;
$$;

-- Only signed-in admins can call these (each checks reports.read).
revoke all on function public.report_finance_summary(date, date) from public, anon;
revoke all on function public.report_finance_by_branch(date, date) from public, anon;
revoke all on function public.report_car_utilisation(date, date) from public, anon;
revoke all on function public.report_trends(date, date, text) from public, anon;
grant execute on function public.report_finance_summary(date, date) to authenticated;
grant execute on function public.report_finance_by_branch(date, date) to authenticated;
grant execute on function public.report_car_utilisation(date, date) to authenticated;
grant execute on function public.report_trends(date, date, text) to authenticated;
