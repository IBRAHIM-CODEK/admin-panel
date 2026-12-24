-- =====================================================================
-- Staff (workers) and more admin details.
--
-- 1. staff: the people who work at the branches but don't use the
--    panel: counter agents, drivers, mechanics, cleaners, valets...
--    Each has a branch, a job and day-to-day duties, and is permanent
--    (full or part time), on contract or casual. Drivers and valets
--    need a driver licence on file. "Delete" archives them, like
--    everything else (see 20261224000300).
-- 2. The Archive knows about staff.
-- 3. Expiry reminders also warn about staff contracts ending and staff
--    driver licences expiring (to admins with staff.write).
-- 4. admins: a phone number, a job title and a home branch. Only the
--    super admin edits admins (same rule as before).
--
-- Permissions staff.read and staff.write come from
-- src/config/permissions.ts (the sync migration after this one).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. staff
-- ---------------------------------------------------------------------
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  -- Where they work. null = not tied to one branch (e.g. a mobile mechanic).
  branch_id uuid references public.branches (id) on delete restrict,
  -- What they do. "duties" says it in their own words.
  job text not null,
  duties text,
  --  permanent_full_time / permanent_part_time: on the payroll
  --  contract: for a fixed time, needs an end date
  --  casual: called in when needed
  employment_type text not null default 'permanent_full_time',
  -- The agency or company a contractor comes through.
  employer text,
  --  active / on_leave / left (left needs an end date)
  status text not null default 'active',
  start_date date not null default current_date,
  -- Contract end, or their last day.
  end_date date,
  -- Needed for jobs that drive customers' cars (driver, valet).
  licence_number text,
  licence_expiry date,
  emergency_contact_name text,
  emergency_contact_phone text,
  notes text,
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Set when "Delete" moved them to the Archive.
  deleted_at timestamptz,
  deleted_by uuid,
  constraint staff_full_name_length check (char_length(trim(full_name)) between 2 and 120),
  constraint staff_email_format check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint staff_phone_length check (phone is null or char_length(phone) between 6 and 30),
  constraint staff_job_check check (job in (
    'counter_agent', 'driver', 'valet', 'mechanic', 'cleaner',
    'fleet_coordinator', 'branch_manager', 'security', 'other'
  )),
  constraint staff_duties_length check (duties is null or char_length(duties) <= 500),
  constraint staff_employment_type_check check (employment_type in (
    'permanent_full_time', 'permanent_part_time', 'contract', 'casual'
  )),
  constraint staff_employer_length check (employer is null or char_length(employer) <= 120),
  constraint staff_status_check check (status in ('active', 'on_leave', 'left')),
  constraint staff_end_after_start check (end_date is null or end_date >= start_date),
  constraint staff_contract_needs_end check (employment_type <> 'contract' or end_date is not null),
  constraint staff_left_needs_end check (status <> 'left' or end_date is not null),
  constraint staff_drivers_need_licence check (
    job not in ('driver', 'valet') or (licence_number is not null and licence_expiry is not null)
  ),
  constraint staff_licence_number_length check (licence_number is null or char_length(licence_number) between 4 and 30),
  constraint staff_emergency_name_length check (emergency_contact_name is null or char_length(emergency_contact_name) <= 120),
  constraint staff_emergency_phone_length check (emergency_contact_phone is null or char_length(emergency_contact_phone) between 6 and 30),
  constraint staff_notes_length check (notes is null or char_length(notes) <= 1000)
);

-- The same email can't be used twice (archived staff don't count).
create unique index staff_email_key on public.staff (lower(email))
  where email is not null and deleted_at is null;
create index staff_branch_id_idx on public.staff (branch_id, status);
create index staff_created_by_idx on public.staff (created_by);
create index staff_end_date_idx on public.staff (end_date) where end_date is not null;
create index staff_licence_expiry_idx on public.staff (licence_expiry) where licence_expiry is not null;
create index staff_deleted_at_idx on public.staff (deleted_at) where deleted_at is not null;

create trigger staff_set_updated_at
before update on public.staff
for each row execute function private.set_updated_at();

create trigger staff_audit after insert or update or delete on public.staff
for each row execute function private.log_row_change();

create trigger a_guard_archived_rows before insert or update on public.staff
for each row execute function private.guard_archived_rows();

create trigger zz_archive_instead_of_delete before delete on public.staff
for each row execute function private.archive_instead_of_delete();

-- Tidies the values, records who added them, and keeps new staff away
-- from archived branches.
create or replace function private.check_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  else
    new.created_by := old.created_by;
  end if;

  new.full_name := trim(new.full_name);
  new.email := nullif(lower(trim(new.email)), '');
  new.phone := nullif(trim(new.phone), '');
  new.licence_number := nullif(upper(trim(new.licence_number)), '');

  if new.branch_id is not null
    and (tg_op = 'INSERT' or new.branch_id is distinct from old.branch_id)
    and exists (
      select 1 from public.branches as branch
      where branch.id = new.branch_id and branch.deleted_at is not null
    ) then
    raise exception 'That branch is archived. Pick another one.';
  end if;

  return new;
end;
$$;

revoke all on function private.check_staff() from public;

create trigger staff_check
before insert or update on public.staff
for each row execute function private.check_staff();

alter table public.staff enable row level security;

create policy "Admins with staff.read can view staff"
on public.staff for select
to authenticated
using ((select private.has_permission('staff.read')));

create policy "Admins with staff.write can add staff"
on public.staff for insert
to authenticated
with check ((select private.has_permission('staff.write')));

create policy "Admins with staff.write can edit staff"
on public.staff for update
to authenticated
using ((select private.has_permission('staff.write')))
with check ((select private.has_permission('staff.write')));

-- A delete becomes an archive (trigger above).
create policy "Admins with staff.write can archive staff"
on public.staff for delete
to authenticated
using ((select private.has_permission('staff.write')));

revoke all on public.staff from anon, authenticated;
grant select, delete on public.staff to authenticated;
grant insert (
  full_name, email, phone, branch_id, job, duties, employment_type, employer, status,
  start_date, end_date, licence_number, licence_expiry, emergency_contact_name,
  emergency_contact_phone, notes
) on public.staff to authenticated;
grant update (
  full_name, email, phone, branch_id, job, duties, employment_type, employer, status,
  start_date, end_date, licence_number, licence_expiry, emergency_contact_name,
  emergency_contact_phone, notes
) on public.staff to authenticated;

-- ---------------------------------------------------------------------
-- 2. The Archive knows about staff (same as 20261224000300, plus staff).
-- ---------------------------------------------------------------------
create or replace function private.is_archivable_table(target_table text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select target_table in (
    'users', 'cars', 'branches', 'complaints', 'car_queries', 'notifications',
    'maintenance_records', 'roles', 'admins', 'verification_documents', 'staff'
  );
$$;

create or replace function public.archived_records(
  target_table text default null,
  search text default null,
  page_size integer default 25,
  page_offset integer default 0
)
returns table (
  table_name text,
  record_id uuid,
  label text,
  deleted_at timestamptz,
  deleted_by uuid,
  deleted_by_name text,
  reason text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('archive.manage') then
    raise exception 'You need permission to see the archive.' using errcode = '42501';
  end if;

  return query
  with archived as (
    select 'users'::text as t, u.id, coalesce(nullif(u.full_name, ''), u.email) as name, u.deleted_at as at, u.deleted_by as by
    from public.users as u where u.deleted_at is not null
    union all
    select 'cars', c.id, c.plate_number || ' (' || c.make || ' ' || c.model || ')', c.deleted_at, c.deleted_by
    from public.cars as c where c.deleted_at is not null
    union all
    select 'branches', b.id, b.name, b.deleted_at, b.deleted_by
    from public.branches as b where b.deleted_at is not null
    union all
    select 'complaints', c.id, c.title, c.deleted_at, c.deleted_by
    from public.complaints as c where c.deleted_at is not null
    union all
    select 'car_queries', q.id, q.subject, q.deleted_at, q.deleted_by
    from public.car_queries as q where q.deleted_at is not null
    union all
    select 'notifications', n.id, n.title, n.deleted_at, n.deleted_by
    from public.notifications as n where n.deleted_at is not null
    union all
    select 'maintenance_records', m.id, initcap(replace(m.kind, '_', ' ')) || ': ' || left(m.description, 80), m.deleted_at, m.deleted_by
    from public.maintenance_records as m where m.deleted_at is not null
    union all
    select 'roles', r.id, r.name, r.deleted_at, r.deleted_by
    from public.roles as r where r.deleted_at is not null
    union all
    select 'admins', a.id, coalesce(nullif(a.full_name, ''), a.email), a.deleted_at, a.deleted_by
    from public.admins as a where a.deleted_at is not null
    union all
    select 'verification_documents', d.id, d.file_name, d.deleted_at, d.deleted_by
    from public.verification_documents as d where d.deleted_at is not null
    union all
    select 'staff', s.id, s.full_name || ' (' || initcap(replace(s.job, '_', ' ')) || ')', s.deleted_at, s.deleted_by
    from public.staff as s where s.deleted_at is not null
  ),
  matching as (
    select archived.*
    from archived
    where (archived_records.target_table is null or archived.t = archived_records.target_table)
      and (
        archived_records.search is null
        or archived_records.search = ''
        or archived.name ilike '%' || archived_records.search || '%'
      )
  )
  select
    matching.t,
    matching.id,
    matching.name,
    matching.at,
    matching.by,
    coalesce(nullif(admin.full_name, ''), admin.email),
    (
      select log.reason
      from public.audit_logs as log
      where log.table_name = matching.t
        and log.record_id = matching.id::text
        and log.action = 'archive'
      order by log.created_at desc
      limit 1
    ),
    count(*) over ()
  from matching
  left join public.admins as admin on admin.id = matching.by
  order by matching.at desc
  limit greatest(least(page_size, 100), 1)
  offset greatest(page_offset, 0);
end;
$$;
revoke all on function public.archived_records(text, text, integer, integer) from public, anon;
grant execute on function public.archived_records(text, text, integer, integer) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Staff reminders in the bell
-- ---------------------------------------------------------------------
alter table public.admin_notifications
  -- The staff member a reminder is about.
  add column staff_id uuid references public.staff (id) on delete cascade;

create index admin_notifications_staff_id_idx on public.admin_notifications (staff_id);

-- Same as before (20261225000200), plus staff contracts ending and
-- staff driver licences expiring. These go to admins with staff.write.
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
      null::uuid as staff_id,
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
      null,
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
        case when member.end_date < current_date then ' has passed' else ' soon' end,
      case when member.employment_type = 'contract' then 'The contract ' else 'Their last day ' end ||
        case when member.end_date < current_date then 'was ' else 'is ' end ||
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
        case when member.licence_expiry < current_date then 'has expired'
          else 'expires soon' end,
      'Their driver licence ' ||
        case when member.licence_expiry < current_date then 'expired on '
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

revoke all on function public.send_expiry_reminders() from public, anon;
grant execute on function public.send_expiry_reminders() to authenticated;

-- ---------------------------------------------------------------------
-- 4. admins: phone, job title and home branch
-- ---------------------------------------------------------------------
alter table public.admins
  add column phone text,
  add column job_title text,
  -- The branch they mostly work for. null = all branches / head office.
  add column branch_id uuid references public.branches (id) on delete set null,
  add constraint admins_phone_length check (phone is null or char_length(phone) between 6 and 30),
  add constraint admins_job_title_length check (job_title is null or char_length(job_title) <= 80);

create index admins_branch_id_idx on public.admins (branch_id);

-- The update policy already allows only the super admin, and not on
-- their own row.
grant update (phone, job_title, branch_id) on public.admins to authenticated;
