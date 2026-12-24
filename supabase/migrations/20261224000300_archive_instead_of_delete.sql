-- =====================================================================
-- Nothing is deleted for good: "Delete" moves a record to the Archive
--
-- How it works, in one paragraph:
--   Each table below gets deleted_at / deleted_by. A BEFORE DELETE
--   trigger turns every DELETE into "set deleted_at = now()" and cancels
--   the real delete, so the row stays in the database no matter who or
--   what sends the DELETE. The existing delete policies still decide WHO
--   may delete (= archive). Lists in the panel hide archived rows; the
--   Archive page (permission archive.manage) shows them and restores them.
--
-- What is in here:
--   1. deleted_at / deleted_by columns, and unique rules that only count
--      records that are not archived (so a plate can be used again)
--   2. archive_instead_of_delete(): the BEFORE DELETE trigger
--   3. guard_archived_rows(): archive columns change only through
--      archive/restore, and archived rows can't be edited
--   4. archive_record() / restore_archived() / archived_records():
--      what the panel calls
--   5. The audit log names these changes "archive" and "restore"
--   6. Views and functions that should skip archived rows
--
-- role_permissions and temporary_access are settings, not records, so
-- they are still removed for real; the audit log keeps every change.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------
-- deleted_by is the admin who archived it. It is a plain uuid, not a
-- foreign key: a second link from these tables to admins would make
-- embeds like roles(admins(count)) or admins(role:roles(name))
-- ambiguous for the API. The audit log keeps who did it as well.
alter table public.users
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.cars
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.branches
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.complaints
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.car_queries
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.notifications
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.maintenance_records
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.roles
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.admins
  add column deleted_at timestamptz,
  add column deleted_by uuid;
alter table public.verification_documents
  add column deleted_at timestamptz,
  add column deleted_by uuid;

-- An archived admin can never be active (so they lose all access).
alter table public.admins
  add constraint admins_archived_not_active check (deleted_at is null or status <> 'active');

-- Unique rules count only records that are not archived.
drop index public.cars_plate_number_key;
create unique index cars_plate_number_key on public.cars (upper(plate_number)) where deleted_at is null;
drop index public.cars_vin_key;
create unique index cars_vin_key on public.cars (vin) where vin is not null and deleted_at is null;
drop index public.users_email_key;
create unique index users_email_key on public.users (lower(email)) where deleted_at is null;
drop index public.branches_name_key;
create unique index branches_name_key on public.branches (lower(name)) where deleted_at is null;
drop index public.roles_name_key;
create unique index roles_name_key on public.roles (name) where deleted_at is null;

-- The Archive page sorts by when things were archived.
create index users_deleted_at_idx on public.users (deleted_at) where deleted_at is not null;
create index cars_deleted_at_idx on public.cars (deleted_at) where deleted_at is not null;
create index branches_deleted_at_idx on public.branches (deleted_at) where deleted_at is not null;
create index complaints_deleted_at_idx on public.complaints (deleted_at) where deleted_at is not null;
create index car_queries_deleted_at_idx on public.car_queries (deleted_at) where deleted_at is not null;
create index notifications_deleted_at_idx on public.notifications (deleted_at) where deleted_at is not null;
create index maintenance_records_deleted_at_idx on public.maintenance_records (deleted_at) where deleted_at is not null;
create index roles_deleted_at_idx on public.roles (deleted_at) where deleted_at is not null;
create index admins_deleted_at_idx on public.admins (deleted_at) where deleted_at is not null;
create index verification_documents_deleted_at_idx on public.verification_documents (deleted_at) where deleted_at is not null;

-- ---------------------------------------------------------------------
-- 2. DELETE becomes "archive"
--    Runs after the table's other BEFORE DELETE checks: Postgres runs
--    triggers of the same kind in name order, and "zz_" sorts last.
--    security definer: the update below needs no update rights; the
--    delete policy has already decided this admin may delete the row.
-- ---------------------------------------------------------------------
create or replace function private.archive_instead_of_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  reason text := private.change_reason();
begin
  -- A cascade from a parent that really was deleted (a verification
  -- request, or a login removed in Supabase) must delete for real, or
  -- this row would point at nothing. Cascades run inside a trigger, so
  -- pg_trigger_depth() is more than 1.
  if pg_trigger_depth() > 1 then
    return old;
  end if;

  -- Already archived: nothing to do.
  if old.deleted_at is not null then
    return null;
  end if;

  -- Same rule as every other admin change: say why.
  if private.is_active_admin() and coalesce(char_length(reason), 0) < 3 then
    raise exception 'Give a reason for this change (at least 3 characters).'
      using errcode = 'P0001', hint = 'change_reason_required';
  end if;

  -- Things that must be sorted out first.
  if tg_table_name = 'cars' and exists (
    select 1 from public.bookings as b
    where b.car_id = old.id and b.status in ('pending', 'confirmed', 'active')
  ) then
    raise exception 'This car has a booking that isn''t finished. Finish or cancel it first.'
      using errcode = 'P0001';
  end if;

  if tg_table_name = 'users' and exists (
    select 1 from public.bookings as b
    where b.user_id = old.id and b.status in ('pending', 'confirmed', 'active')
  ) then
    raise exception 'This customer has a booking that isn''t finished. Finish or cancel it first.'
      using errcode = 'P0001';
  end if;

  if tg_table_name = 'branches' and exists (
    select 1 from public.cars as c
    where c.branch_id = old.id and c.deleted_at is null
  ) then
    raise exception 'Move this branch''s cars to another branch first.'
      using errcode = 'P0001';
  end if;

  if tg_table_name = 'roles' and private.role_is_in_use(old.id) then
    raise exception 'Admins still have this role. Give them another role first.'
      using errcode = 'P0001';
  end if;

  -- Archive it. The flag lets guard_archived_rows() allow the change.
  perform set_config('flux.archive_change', 'on', true);

  if tg_table_name = 'admins' then
    -- An archived admin is also suspended, so they lose all access.
    update public.admins
    set deleted_at = now(), deleted_by = me, status = 'suspended'
    where id = old.id;

    -- Their unfinished complaints go back to "not assigned".
    update public.complaints
    set assigned_admin_id = null
    where assigned_admin_id = old.id
      and deleted_at is null
      and status in ('open', 'in_progress');
  else
    execute format(
      'update public.%I set deleted_at = now(), deleted_by = $1 where id = $2',
      tg_table_name
    ) using me, old.id;
  end if;

  perform set_config('flux.archive_change', 'off', true);

  -- Returning null cancels the real delete.
  return null;
end;
$$;
revoke all on function private.archive_instead_of_delete() from public;

create trigger zz_archive_instead_of_delete before delete on public.users
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.cars
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.branches
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.complaints
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.car_queries
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.notifications
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.maintenance_records
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.roles
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.admins
for each row execute function private.archive_instead_of_delete();
create trigger zz_archive_instead_of_delete before delete on public.verification_documents
for each row execute function private.archive_instead_of_delete();

-- ---------------------------------------------------------------------
-- 3. Guard: deleted_at / deleted_by change only through archive and
--    restore, new records can't start archived, and an archived record
--    can't be edited (restore it first). Changes made by other triggers
--    (depth > 1) are allowed.
-- ---------------------------------------------------------------------
create or replace function private.guard_archived_rows()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  archiving boolean := coalesce(current_setting('flux.archive_change', true), '') = 'on';
begin
  if archiving then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.deleted_at is not null or new.deleted_by is not null then
      raise exception 'A new record can''t start out archived.' using errcode = '42501';
    end if;
    return new;
  end if;

  if (new.deleted_at, new.deleted_by) is distinct from (old.deleted_at, old.deleted_by) then
    raise exception 'Use Delete to archive a record, and the Archive page to restore it.'
      using errcode = '42501';
  end if;

  if old.deleted_at is not null and pg_trigger_depth() = 1 then
    raise exception 'This record is archived. Restore it from the Archive page before changing it.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;
revoke all on function private.guard_archived_rows() from public;

-- "a_" sorts first, so the guard runs before the other update triggers.
create trigger a_guard_archived_rows before insert or update on public.users
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.cars
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.branches
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.complaints
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.car_queries
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.notifications
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.maintenance_records
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.roles
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.admins
for each row execute function private.guard_archived_rows();
create trigger a_guard_archived_rows before insert or update on public.verification_documents
for each row execute function private.guard_archived_rows();

-- ---------------------------------------------------------------------
-- 4. What the panel calls
-- ---------------------------------------------------------------------

-- The tables that have an archive (also used by the two functions below).
create or replace function private.is_archivable_table(target_table text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select target_table in (
    'users', 'cars', 'branches', 'complaints', 'car_queries', 'notifications',
    'maintenance_records', 'roles', 'admins', 'verification_documents'
  );
$$;

-- archive_record('cars', id): "Delete" in the panel. Runs as the caller,
-- so the table's delete policy decides if they may. Send the reason in
-- the x-change-reason header, as for every other change.
create or replace function public.archive_record(target_table text, record_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  is_archived boolean;
begin
  if not private.is_archivable_table(target_table) then
    raise exception 'These records can''t be deleted.' using errcode = '42501';
  end if;

  -- The trigger in part 2 turns this into an archive.
  execute format('delete from public.%I where id = $1', target_table) using record_id;

  -- The delete policy skips rows the caller may not delete, without an
  -- error. Check the row really is archived now.
  execute format('select deleted_at is not null from public.%I where id = $1', target_table)
  into is_archived
  using record_id;

  if is_archived is distinct from true then
    raise exception 'You can''t delete this, or it no longer exists.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.archive_record(text, uuid) from public, anon;
grant execute on function public.archive_record(text, uuid) to authenticated;

-- restore_archived('cars', id): the Restore button on the Archive page.
create or replace function public.restore_archived(target_table text, record_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  restored_count integer;
begin
  if not private.has_permission('archive.manage') then
    raise exception 'You need permission to restore archived records.' using errcode = '42501';
  end if;
  if not private.is_archivable_table(target_table) then
    raise exception 'These records can''t be restored.' using errcode = '42501';
  end if;
  if coalesce(char_length(private.change_reason()), 0) < 3 then
    raise exception 'Give a reason for this change (at least 3 characters).'
      using errcode = 'P0001', hint = 'change_reason_required';
  end if;

  -- A restored admin needs a role that isn't archived. (They come back
  -- suspended; turn them on again on the All admins page.)
  if target_table = 'admins' and exists (
    select 1 from public.admins as a
    join public.roles as r on r.id = a.role_id
    where a.id = record_id and r.deleted_at is not null
  ) then
    raise exception 'This admin''s role is archived. Restore the role first.' using errcode = 'P0001';
  end if;

  perform set_config('flux.archive_change', 'on', true);
  begin
    execute format(
      'update public.%I set deleted_at = null, deleted_by = null where id = $1 and deleted_at is not null',
      target_table
    ) using record_id;
    get diagnostics restored_count = row_count;
  exception when unique_violation then
    raise exception 'Something that isn''t archived already uses the same name, email or plate. Change that one first.'
      using errcode = 'P0001';
  end;
  perform set_config('flux.archive_change', 'off', true);

  if restored_count = 0 then
    raise exception 'This record isn''t in the archive.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.restore_archived(text, uuid) from public, anon;
grant execute on function public.restore_archived(text, uuid) to authenticated;

-- archived_records(): everything in the Archive, newest first, with a
-- readable name, who archived it and why (from the audit log).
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
-- 5. Audit log: call these changes "archive" and "restore"
--    (Same function as in 20261223210000_change_reasons.sql, plus the
--    "action" lines.)
-- ---------------------------------------------------------------------
alter table public.audit_logs drop constraint audit_logs_action_check;
alter table public.audit_logs
  add constraint audit_logs_action_check
  check (action in ('insert', 'update', 'delete', 'archive', 'restore'));

create or replace function private.log_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  old_data jsonb;
  row_id text;
  reason text;
  action text := lower(tg_op);
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    old_data := to_jsonb(old);
  end if;

  -- Most tables have an "id". role_permissions uses role_id instead.
  row_id := coalesce(row_data ->> 'id', row_data ->> 'role_id');

  -- deleted_at going from empty to set = archived; the other way = restored.
  if tg_op = 'UPDATE' and row_data ? 'deleted_at' then
    if old_data ->> 'deleted_at' is null and row_data ->> 'deleted_at' is not null then
      action := 'archive';
    elsif old_data ->> 'deleted_at' is not null and row_data ->> 'deleted_at' is null then
      action := 'restore';
    end if;
  end if;

  reason := private.change_reason();

  -- pg_trigger_depth() = 1: the admin changed this row directly
  -- (not a trigger or a cascade changing it for them).
  if tg_op in ('UPDATE', 'DELETE')
    and pg_trigger_depth() = 1
    and private.is_active_admin()
    and coalesce(char_length(reason), 0) < 3
  then
    raise exception 'Give a reason for this change (at least 3 characters).'
      using errcode = 'P0001', hint = 'change_reason_required';
  end if;

  insert into public.audit_logs
    (actor_id, actor_email, action, table_name, record_id, old_data, new_data, reason)
  values (
    (select auth.uid()),
    (select auth.jwt() ->> 'email'),
    action,
    tg_table_name,
    row_id,
    old_data,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end,
    reason
  );

  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Views and functions that should skip archived rows
-- ---------------------------------------------------------------------
create or replace view public.dashboard_daily_signups
with (security_invoker = true)
as
select
  calendar.day::date as day,
  count(app_user.id)::int as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.users as app_user
  on app_user.created_at >= calendar.day
  and app_user.created_at < calendar.day + interval '1 day'
  and app_user.deleted_at is null
group by calendar.day
order by calendar.day;

create or replace view public.dashboard_daily_complaints
with (security_invoker = true)
as
select
  calendar.day::date as day,
  count(complaint.id)::int as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.complaints as complaint
  on complaint.created_at >= calendar.day
  and complaint.created_at < calendar.day + interval '1 day'
  and complaint.deleted_at is null
group by calendar.day
order by calendar.day;

create or replace view public.dashboard_cars_by_status
with (security_invoker = true)
as
select
  car.status,
  count(*)::int as total
from public.cars as car
where car.deleted_at is null
group by car.status;

create or replace view public.dashboard_open_complaints_by_priority
with (security_invoker = true)
as
select
  complaint.priority,
  count(*)::int as total
from public.complaints as complaint
where complaint.status in ('open', 'in_progress')
  and complaint.deleted_at is null
group by complaint.priority;

create or replace view public.car_latest_locations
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
where car.deleted_at is null
order by location.car_id, location.recorded_at desc;

-- Admins who are archived don't hold a role "in use".
create or replace function private.role_is_in_use(target_role_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins as a
    where a.role_id = target_role_id and a.deleted_at is null
  );
$$;

-- A branch's cars: archived cars and branches are left alone.
create or replace function public.set_branch_cars(target_branch_id uuid, car_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Without this check the updates below would quietly change nothing.
  if not (select private.has_permission('cars.write')) then
    raise exception 'You need permission to edit cars to change a branch''s cars.';
  end if;

  if not exists (
    select 1 from public.branches
    where branches.id = target_branch_id and branches.deleted_at is null
  ) then
    raise exception 'This branch doesn''t exist.';
  end if;

  -- Cars taken off this branch have no home branch until given one.
  update public.cars
  set branch_id = null
  where cars.branch_id = target_branch_id
    and cars.deleted_at is null
    and not (cars.id = any (car_ids));

  -- Picked cars move here (from another branch, or from none).
  update public.cars
  set branch_id = target_branch_id
  where cars.id = any (car_ids)
    and cars.deleted_at is null
    and cars.branch_id is distinct from target_branch_id;
end;
$$;

-- At most 5 files per request: archived files don't count.
create or replace function private.check_verification_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  request record;
  file_count integer;
begin
  select verification_requests.id, verification_requests.user_id, verification_requests.status
  into request
  from public.verification_requests
  where verification_requests.id = new.request_id;

  if request.id is null then
    raise exception 'This verification request doesn''t exist.';
  end if;
  if request.status <> 'pending' then
    raise exception 'Files can only be added while the request is pending.';
  end if;

  select count(*) into file_count
  from public.verification_documents
  where verification_documents.request_id = new.request_id
    and verification_documents.deleted_at is null;
  if file_count >= 5 then
    raise exception 'A verification request can have at most 5 files.';
  end if;

  if new.storage_path not like request.user_id::text || '/' || request.id::text || '/%' then
    raise exception 'The file is not in this request''s folder.';
  end if;

  if not exists (
    select 1 from storage.objects
    where objects.bucket_id = 'verification-documents' and objects.name = new.storage_path
  ) then
    raise exception 'The file was not uploaded.';
  end if;

  new.uploaded_by := (select admins.id from public.admins where admins.id = (select auth.uid()));
  return new;
end;
$$;

-- An archived customer can't use the app (device registration).
create or replace function public.register_my_device(
  device_key text,
  platform text,
  app_version text,
  push_token text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  my_user_id uuid;
begin
  select users.id into my_user_id
  from public.users
  where users.auth_user_id = auth.uid()
    and users.status = 'active'
    and users.deleted_at is null;

  if my_user_id is null then
    raise exception 'Only signed-in customers can register a device.';
  end if;

  insert into public.user_devices (user_id, device_key, platform, app_version, push_token, last_seen_at)
  values (my_user_id, register_my_device.device_key, register_my_device.platform,
          register_my_device.app_version, register_my_device.push_token, now())
  on conflict (device_key) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        app_version = excluded.app_version,
        push_token = excluded.push_token,
        last_seen_at = now();
end;
$$;

-- New bookings can't use an archived car or customer.
create or replace function private.refuse_archived_in_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.cars where cars.id = new.car_id and cars.deleted_at is not null) then
    raise exception 'This car is archived. Restore it before booking it.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.users where users.id = new.user_id and users.deleted_at is not null) then
    raise exception 'This customer is archived. Restore them before booking for them.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.refuse_archived_in_booking() from public;

create trigger bookings_refuse_archived
before insert on public.bookings
for each row execute function private.refuse_archived_in_booking();
