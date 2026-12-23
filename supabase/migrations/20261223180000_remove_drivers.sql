-- =====================================================================
-- Remove drivers.
--
-- Flux is a self-drive car rental business: customers drive the cars
-- themselves, so there are no drivers to manage. This removes the
-- drivers table, driver GPS history, driver complaints and driver
-- notifications. The old driver pages are still in git history (the
-- commit before branch feature/remove-drivers).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Complaints are now always about a car.
-- ---------------------------------------------------------------------
delete from public.complaints where subject_type = 'driver';

-- This view splits complaints into "car" and "driver", so it goes first.
-- It is created again below with one total per day.
drop view public.dashboard_daily_complaints;

drop index public.complaints_list_idx;
drop index public.complaints_driver_id_idx;

alter table public.complaints drop constraint complaints_subject_matches;
alter table public.complaints drop constraint complaints_subject_type_check;
alter table public.complaints drop column driver_id;
alter table public.complaints drop column subject_type;
alter table public.complaints alter column car_id set not null;

create index complaints_list_idx on public.complaints (status, created_at desc);

-- Complaints opened per day for the last 30 days.
create view public.dashboard_daily_complaints
with (security_invoker = true)
as
select
  calendar.day::date as day,
  count(complaint.id)::int as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.complaints as complaint
  on complaint.created_at >= calendar.day
  and complaint.created_at < calendar.day + interval '1 day'
group by calendar.day
order by calendar.day;

revoke all on public.dashboard_daily_complaints from anon, authenticated;
grant select on public.dashboard_daily_complaints to authenticated;

-- ---------------------------------------------------------------------
-- 2. Notifications go to users or admins, never to drivers.
-- ---------------------------------------------------------------------
delete from public.notifications where audience in ('all_drivers', 'single_driver');

drop index public.notifications_driver_id_idx;

alter table public.notifications drop constraint notifications_audience_target;
alter table public.notifications drop constraint notifications_audience_check;
alter table public.notifications drop column driver_id;

alter table public.notifications add constraint notifications_audience_check
  check (audience in ('all_users', 'admins', 'single_user'));

-- "One user" needs a user_id; the other audiences must not have one.
alter table public.notifications add constraint notifications_audience_target check (
  (audience = 'single_user' and user_id is not null)
  or (audience in ('all_users', 'admins') and user_id is null)
);

-- ---------------------------------------------------------------------
-- 3. Driver GPS history and the drivers themselves.
-- (Dropping a table also drops its policies, indexes and triggers.)
-- ---------------------------------------------------------------------
drop view public.driver_latest_locations;
drop table public.driver_locations;
drop table public.drivers;

-- The drivers.read and drivers.write permissions are removed by the
-- permissions sync migration that comes after this one.
