-- =====================================================================
-- Dashboard chart views
--
-- Small read-only summaries for the charts on the Home page, so the
-- browser downloads a few totals instead of every row.
--
-- security_invoker = true makes each view run with the caller's own
-- permissions, so the Row Level Security on users, cars and complaints
-- still decides what a role can see. Without the right *.read
-- permission the totals simply come back as 0.
--
-- Days are calendar days in the database time zone (UTC on Supabase).
-- =====================================================================

-- ---------------------------------------------------------------------
-- New users per day for the last 30 days.
-- Every day is listed, even days with no sign-ups (total = 0).
-- ---------------------------------------------------------------------
create view public.dashboard_daily_signups
with (security_invoker = true)
as
select
  calendar.day::date as day,
  count(app_user.id)::int as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.users as app_user
  on app_user.created_at >= calendar.day
  and app_user.created_at < calendar.day + interval '1 day'
group by calendar.day
order by calendar.day;

-- ---------------------------------------------------------------------
-- Complaints opened per day for the last 30 days, split into
-- complaints about cars and complaints about drivers.
-- ---------------------------------------------------------------------
create view public.dashboard_daily_complaints
with (security_invoker = true)
as
select
  calendar.day::date as day,
  (count(complaint.id) filter (where complaint.subject_type = 'car'))::int as car_total,
  (count(complaint.id) filter (where complaint.subject_type = 'driver'))::int as driver_total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.complaints as complaint
  on complaint.created_at >= calendar.day
  and complaint.created_at < calendar.day + interval '1 day'
group by calendar.day
order by calendar.day;

-- ---------------------------------------------------------------------
-- How many cars are in each status right now.
-- ---------------------------------------------------------------------
create view public.dashboard_cars_by_status
with (security_invoker = true)
as
select
  car.status,
  count(*)::int as total
from public.cars as car
group by car.status;

-- ---------------------------------------------------------------------
-- Complaints that still need work (open or in progress), by priority.
-- ---------------------------------------------------------------------
create view public.dashboard_open_complaints_by_priority
with (security_invoker = true)
as
select
  complaint.priority,
  count(*)::int as total
from public.complaints as complaint
where complaint.status in ('open', 'in_progress')
group by complaint.priority;

-- ---------------------------------------------------------------------
-- Privileges: signed-in admins may read the views (RLS on the tables
-- underneath still applies). Signed-out visitors get nothing.
-- ---------------------------------------------------------------------
revoke all on public.dashboard_daily_signups, public.dashboard_daily_complaints,
  public.dashboard_cars_by_status, public.dashboard_open_complaints_by_priority
  from anon, authenticated;

grant select on public.dashboard_daily_signups, public.dashboard_daily_complaints,
  public.dashboard_cars_by_status, public.dashboard_open_complaints_by_priority
  to authenticated;
