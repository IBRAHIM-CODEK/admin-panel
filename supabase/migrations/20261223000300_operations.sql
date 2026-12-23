-- =====================================================================
-- Migration 3: day-to-day operations
--
--   * car_locations / driver_locations: GPS history (append-only)
--   * car_latest_locations / driver_latest_locations: newest point per
--     car or driver, used by the "Locations" pages
--   * complaints: complaints about a car OR a driver
--   * car_queries: questions users ask about cars
--   * notifications: messages admins send to users, drivers or admins
-- =====================================================================

-- ---------------------------------------------------------------------
-- car_locations: GPS points sent by the car tracker.
-- Rows are never edited, so there is no updated_at column here.
-- ---------------------------------------------------------------------
create table public.car_locations (
  id bigint generated always as identity primary key,
  car_id uuid not null references public.cars (id) on delete cascade,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  speed_kmh numeric(5, 1),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint car_locations_latitude_range check (latitude between -90 and 90),
  constraint car_locations_longitude_range check (longitude between -180 and 180),
  constraint car_locations_speed_range check (speed_kmh is null or speed_kmh between 0 and 400)
);

-- Covers "latest point for each car" and "history for one car".
create index car_locations_car_recorded_idx on public.car_locations (car_id, recorded_at desc);

-- ---------------------------------------------------------------------
-- driver_locations: GPS points sent by the driver's phone.
-- ---------------------------------------------------------------------
create table public.driver_locations (
  id bigint generated always as identity primary key,
  driver_id uuid not null references public.drivers (id) on delete cascade,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  speed_kmh numeric(5, 1),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint driver_locations_latitude_range check (latitude between -90 and 90),
  constraint driver_locations_longitude_range check (longitude between -180 and 180),
  constraint driver_locations_speed_range check (speed_kmh is null or speed_kmh between 0 and 400)
);

create index driver_locations_driver_recorded_idx on public.driver_locations (driver_id, recorded_at desc);

-- ---------------------------------------------------------------------
-- Latest-location views.
-- security_invoker = true makes the view respect the RLS policies of
-- the tables it reads from (without it, views skip RLS).
-- ---------------------------------------------------------------------
create view public.car_latest_locations
with (security_invoker = true)
as
select distinct on (location.car_id)
  location.car_id,
  car.plate_number,
  car.make,
  car.model,
  car.status as car_status,
  location.latitude,
  location.longitude,
  location.speed_kmh,
  location.recorded_at
from public.car_locations as location
join public.cars as car on car.id = location.car_id
order by location.car_id, location.recorded_at desc;

create view public.driver_latest_locations
with (security_invoker = true)
as
select distinct on (location.driver_id)
  location.driver_id,
  driver.full_name,
  driver.phone,
  driver.status as driver_status,
  location.latitude,
  location.longitude,
  location.speed_kmh,
  location.recorded_at
from public.driver_locations as location
join public.drivers as driver on driver.id = location.driver_id
order by location.driver_id, location.recorded_at desc;

-- ---------------------------------------------------------------------
-- complaints: one table for both car and driver complaints.
-- subject_type says which one, and exactly one of car_id / driver_id
-- must be filled in to match it.
-- ---------------------------------------------------------------------
create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null,
  car_id uuid references public.cars (id) on delete cascade,
  driver_id uuid references public.drivers (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  title text not null,
  description text not null default '',
  priority text not null default 'medium',
  status text not null default 'open',
  assigned_admin_id uuid references public.admins (id) on delete set null,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint complaints_subject_type_check check (subject_type in ('car', 'driver')),
  constraint complaints_subject_matches check (
    (subject_type = 'car' and car_id is not null and driver_id is null)
    or (subject_type = 'driver' and driver_id is not null and car_id is null)
  ),
  constraint complaints_title_length check (char_length(title) between 3 and 150),
  constraint complaints_description_length check (char_length(description) <= 5000),
  constraint complaints_priority_check check (priority in ('low', 'medium', 'high', 'urgent')),
  constraint complaints_status_check check (status in ('open', 'in_progress', 'resolved', 'closed')),
  constraint complaints_resolution_note_length
    check (resolution_note is null or char_length(resolution_note) <= 5000)
);

create index complaints_car_id_idx on public.complaints (car_id);
create index complaints_driver_id_idx on public.complaints (driver_id);
create index complaints_user_id_idx on public.complaints (user_id);
create index complaints_assigned_admin_id_idx on public.complaints (assigned_admin_id);
create index complaints_list_idx on public.complaints (subject_type, status, created_at desc);
create index complaints_title_trgm_idx on public.complaints using gin (title extensions.gin_trgm_ops);

create trigger complaints_set_updated_at
before update on public.complaints
for each row execute function private.set_updated_at();

-- Fill in resolved_at when a complaint is resolved or closed, and clear
-- it again if the complaint is re-opened.
create or replace function private.stamp_complaint_resolution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('resolved', 'closed') then
    if new.resolved_at is null then
      new.resolved_at := now();
    end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_complaint_resolution() from public;

create trigger complaints_stamp_resolution
before insert or update on public.complaints
for each row execute function private.stamp_complaint_resolution();

-- ---------------------------------------------------------------------
-- car_queries: questions users ask about a car (or cars in general).
-- ---------------------------------------------------------------------
create table public.car_queries (
  id uuid primary key default gen_random_uuid(),
  car_id uuid references public.cars (id) on delete set null,
  user_id uuid references public.users (id) on delete set null,
  subject text not null,
  message text not null,
  status text not null default 'open',
  answer text,
  answered_by uuid references public.admins (id) on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint car_queries_subject_length check (char_length(subject) between 3 and 150),
  constraint car_queries_message_length check (char_length(message) between 1 and 5000),
  constraint car_queries_answer_length check (answer is null or char_length(answer) <= 5000),
  constraint car_queries_status_check check (status in ('open', 'answered', 'closed')),
  constraint car_queries_answered_needs_answer check (status <> 'answered' or answer is not null)
);

create index car_queries_car_id_idx on public.car_queries (car_id);
create index car_queries_user_id_idx on public.car_queries (user_id);
create index car_queries_answered_by_idx on public.car_queries (answered_by);
create index car_queries_status_created_idx on public.car_queries (status, created_at desc);
create index car_queries_subject_trgm_idx on public.car_queries using gin (subject extensions.gin_trgm_ops);

create trigger car_queries_set_updated_at
before update on public.car_queries
for each row execute function private.set_updated_at();

-- When an answer is written, record who answered and when.
create or replace function private.stamp_query_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.answer is distinct from old.answer and new.answer is not null then
    new.answered_by := (select auth.uid());
    new.answered_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_query_answer() from public;

create trigger car_queries_stamp_answer
before update on public.car_queries
for each row execute function private.stamp_query_answer();

-- ---------------------------------------------------------------------
-- notifications: messages written by admins.
-- audience decides who receives it; single_user / single_driver also
-- need the matching user_id / driver_id.
-- Actual push/email delivery is done by a separate service that reads
-- rows with status = 'sent'.
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  audience text not null,
  user_id uuid references public.users (id) on delete cascade,
  driver_id uuid references public.drivers (id) on delete cascade,
  status text not null default 'draft',
  created_by uuid default auth.uid() references public.admins (id) on delete set null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notifications_title_length check (char_length(title) between 1 and 120),
  constraint notifications_body_length check (char_length(body) between 1 and 2000),
  constraint notifications_audience_check
    check (audience in ('all_users', 'all_drivers', 'admins', 'single_user', 'single_driver')),
  constraint notifications_audience_target check (
    (audience = 'single_user' and user_id is not null and driver_id is null)
    or (audience = 'single_driver' and driver_id is not null and user_id is null)
    or (audience in ('all_users', 'all_drivers', 'admins') and user_id is null and driver_id is null)
  ),
  constraint notifications_status_check check (status in ('draft', 'sent')),
  constraint notifications_sent_has_time check (status <> 'sent' or sent_at is not null)
);

create index notifications_user_id_idx on public.notifications (user_id);
create index notifications_driver_id_idx on public.notifications (driver_id);
create index notifications_created_by_idx on public.notifications (created_by);
create index notifications_status_created_idx on public.notifications (status, created_at desc);

create trigger notifications_set_updated_at
before update on public.notifications
for each row execute function private.set_updated_at();

-- Set sent_at automatically when the status becomes 'sent'.
create or replace function private.stamp_notification_sent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'sent' and new.sent_at is null then
    new.sent_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_notification_sent() from public;

create trigger notifications_stamp_sent
before insert or update on public.notifications
for each row execute function private.stamp_notification_sent();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.car_locations enable row level security;
alter table public.driver_locations enable row level security;
alter table public.complaints enable row level security;
alter table public.car_queries enable row level security;
alter table public.notifications enable row level security;

-- locations: read only for admins. GPS points are written by the
-- tracking service with its own server key, never from the browser.
create policy "Admins with locations.read can view car locations"
on public.car_locations for select
to authenticated
using ((select private.has_permission('locations.read')));

create policy "Admins with locations.read can view driver locations"
on public.driver_locations for select
to authenticated
using ((select private.has_permission('locations.read')));

-- complaints -------------------------------------------------------------
create policy "Admins with complaints.read can view complaints"
on public.complaints for select
to authenticated
using ((select private.has_permission('complaints.read')));

create policy "Admins with complaints.write can create complaints"
on public.complaints for insert
to authenticated
with check ((select private.has_permission('complaints.write')));

create policy "Admins with complaints.write can edit complaints"
on public.complaints for update
to authenticated
using ((select private.has_permission('complaints.write')))
with check ((select private.has_permission('complaints.write')));

create policy "Admins with complaints.write can delete complaints"
on public.complaints for delete
to authenticated
using ((select private.has_permission('complaints.write')));

-- car_queries ------------------------------------------------------------
create policy "Admins with queries.read can view car queries"
on public.car_queries for select
to authenticated
using ((select private.has_permission('queries.read')));

create policy "Admins with queries.write can create car queries"
on public.car_queries for insert
to authenticated
with check ((select private.has_permission('queries.write')));

create policy "Admins with queries.write can answer car queries"
on public.car_queries for update
to authenticated
using ((select private.has_permission('queries.write')))
with check ((select private.has_permission('queries.write')));

create policy "Admins with queries.write can delete car queries"
on public.car_queries for delete
to authenticated
using ((select private.has_permission('queries.write')));

-- notifications ----------------------------------------------------------
create policy "Admins with notifications.read can view notifications"
on public.notifications for select
to authenticated
using ((select private.has_permission('notifications.read')));

create policy "Admins with notifications.write can create notifications"
on public.notifications for insert
to authenticated
with check ((select private.has_permission('notifications.write')));

-- Only drafts can be edited; a sent notification is final.
create policy "Admins with notifications.write can edit drafts"
on public.notifications for update
to authenticated
using ((select private.has_permission('notifications.write')) and status = 'draft')
with check ((select private.has_permission('notifications.write')));

create policy "Admins with notifications.write can delete drafts"
on public.notifications for delete
to authenticated
using ((select private.has_permission('notifications.write')) and status = 'draft');

-- ---------------------------------------------------------------------
-- Table privileges (signed-out visitors get nothing).
-- ---------------------------------------------------------------------
revoke all on public.car_locations, public.driver_locations, public.complaints,
  public.car_queries, public.notifications from anon;
revoke all on public.car_locations, public.driver_locations, public.complaints,
  public.car_queries, public.notifications from authenticated;
revoke all on public.car_latest_locations, public.driver_latest_locations from anon, authenticated;

grant select on public.car_locations, public.driver_locations to authenticated;
grant select on public.car_latest_locations, public.driver_latest_locations to authenticated;

grant select, insert, update, delete on public.complaints to authenticated;
grant select, insert, update, delete on public.car_queries to authenticated;

-- created_by and sent_at are set by the database, not by the browser.
grant select, delete on public.notifications to authenticated;
grant insert (title, body, audience, user_id, driver_id, status) on public.notifications to authenticated;
grant update (title, body, audience, user_id, driver_id, status) on public.notifications to authenticated;
