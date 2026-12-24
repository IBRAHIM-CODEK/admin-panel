-- =====================================================================
-- More car details (insurance, registration state, next service) and
-- reminders in the bell when something is about to run out.
--
-- 1. New columns on cars: insurer, policy number, cover type, excess,
--    the state the car is registered in, and when the next service is
--    due (by date and/or odometer).
-- 2. admin_notifications gets a new kind, "expiry_reminder", with a
--    link to the car, and a reminder_key so the same reminder is never
--    sent twice.
-- 3. public.send_expiry_reminders(): the panel calls it when it opens.
--    It sends each admin who can edit cars one reminder per car and
--    thing (registration, insurance, service) that is overdue or due
--    soon. It is safe to call as often as you like.
--
-- Supabase can also run it on a timer (Database > Cron, if the pg_cron
-- extension is turned on):
--   select cron.schedule('expiry-reminders', '0 7 * * *',
--     'select public.send_expiry_reminders()');
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Car details
-- ---------------------------------------------------------------------
alter table public.cars
  add column insurance_provider text,
  add column insurance_policy_number text,
  -- comprehensive / third_party_fire_theft / third_party_property
  add column insurance_cover text,
  -- What the business pays towards a claim, in dollars.
  add column insurance_excess numeric(10, 2),
  -- Australian state or territory the car is registered in.
  add column registration_state text,
  -- When the next service is due. Either or both can be set.
  add column next_service_due_date date,
  add column next_service_due_km integer;

alter table public.cars
  add constraint cars_insurance_provider_length
    check (insurance_provider is null or char_length(insurance_provider) between 1 and 80),
  add constraint cars_insurance_policy_number_length
    check (insurance_policy_number is null or char_length(insurance_policy_number) between 1 and 60),
  add constraint cars_insurance_cover_check
    check (insurance_cover is null
      or insurance_cover in ('comprehensive', 'third_party_fire_theft', 'third_party_property')),
  add constraint cars_insurance_excess_range
    check (insurance_excess is null or insurance_excess between 0 and 100000),
  add constraint cars_registration_state_check
    check (registration_state is null
      or registration_state in ('ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA')),
  add constraint cars_next_service_due_km_range
    check (next_service_due_km is null or next_service_due_km between 0 and 2000000);

-- True when the odometer is within 1000 km of the next service. Worked out
-- by the database on every save, so lists can filter on it.
alter table public.cars
  add column service_due_by_km boolean generated always as (
    next_service_due_km is not null and odometer_km >= next_service_due_km - 1000
  ) stored;

-- "Which cars need attention soon?" (the Cars page filter and the
-- reminders below).
create index cars_registration_expiry_idx on public.cars (registration_expiry)
  where deleted_at is null;
create index cars_insurance_expiry_idx on public.cars (insurance_expiry)
  where deleted_at is null;
create index cars_next_service_due_date_idx on public.cars (next_service_due_date)
  where deleted_at is null;

-- ---------------------------------------------------------------------
-- 2. Reminders in the bell
-- ---------------------------------------------------------------------
alter table public.admin_notifications
  -- The car a reminder is about.
  add column car_id uuid references public.cars (id) on delete cascade,
  -- Names one reminder, e.g. "car:<id>:insurance:2027-03-01". The same
  -- admin never gets the same key twice. Null for other messages.
  add column reminder_key text;

alter table public.admin_notifications
  drop constraint admin_notifications_kind_check,
  add constraint admin_notifications_kind_check
    check (kind in ('complaint_assigned', 'expiry_reminder')),
  add constraint admin_notifications_reminder_key_length
    check (reminder_key is null or char_length(reminder_key) <= 200);

create index admin_notifications_car_id_idx on public.admin_notifications (car_id);
create unique index admin_notifications_reminder_key_key
  on public.admin_notifications (admin_id, reminder_key)
  where reminder_key is not null;

-- How far ahead reminders start. Keep in step with the panel
-- (src/features/cars/carExpiry.ts).
create or replace function private.expiry_warning_days()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 30;
$$;

-- Sends the reminders and returns how many new ones were sent.
-- security definer: it writes other admins' bell messages, which no
-- admin can do directly. Any active admin may run it; it only ever
-- sends the reminders the rules below call for.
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
  -- Only signed-in, active admins (or the database itself, e.g. cron).
  if (select auth.uid()) is not null and not exists (
    select 1 from public.admins as admin
    where admin.id = (select auth.uid())
      and admin.status = 'active'
      and admin.deleted_at is null
  ) then
    raise exception 'Only active admins can do this.' using errcode = '42501';
  end if;

  with due_items as (
    -- Registration
    select
      car.id as car_id,
      'registration' as thing,
      car.registration_expiry as due_day,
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

    -- Insurance
    select
      car.id,
      'insurance',
      car.insurance_expiry,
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

    -- Service, by date or by odometer
    select
      car.id,
      'service',
      coalesce(car.next_service_due_date, current_date),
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
  ),
  -- Everyone who can act on it: active admins who may edit cars.
  receivers as (
    select admin.id as admin_id
    from public.admins as admin
    where admin.status = 'active'
      and admin.deleted_at is null
      and private.admin_has_permission(admin.id, 'cars.write')
  ),
  inserted as (
    insert into public.admin_notifications (admin_id, kind, title, body, car_id, reminder_key)
    select
      receiver.admin_id,
      'expiry_reminder',
      item.title,
      item.body,
      item.car_id,
      -- Includes the date: a renewed (and later expiring) policy is a
      -- new reminder.
      'car:' || item.car_id || ':' || item.thing || ':' || item.due_day
    from due_items as item
    cross join receivers as receiver
    on conflict (admin_id, reminder_key) where reminder_key is not null do nothing
    returning 1
  )
  select count(*)::int into sent_count from inserted;

  return sent_count;
end;
$$;

revoke all on function public.send_expiry_reminders() from public, anon;
grant execute on function public.send_expiry_reminders() to authenticated;
