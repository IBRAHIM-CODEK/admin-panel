-- =====================================================================
-- Complaint handling
--
-- Before: assigning a complaint only stored a name. The assignee was
-- not told, anyone could be picked (even admins who can't change
-- complaints), and one permission (complaints.write) did everything.
--
-- Now there are three complaint permissions, each with one job:
--   complaints.write    raise complaints, edit their details (title,
--                       description, priority, car, customer), delete
--   complaints.assign   choose who handles a complaint
--   complaints.resolve  work on the complaints assigned to YOU: change
--                       the status and resolution note, add notes,
--                       send the customer a notification
-- The super admin can work on any complaint.
--
-- Rules the database checks (so the app can't skip them):
--   - only active admins with complaints.resolve can be assigned
--   - a complaint can't be marked resolved without a resolution note
--   - each changed column needs the permission above for it
--
-- New tables:
--   complaint_activity   the history of a complaint: notes, status
--                        changes, reassignments, customer notifications
--   admin_notifications  messages for one admin, shown in the bell in
--                        the top bar ("A complaint was assigned to you")
--
-- New functions the app calls:
--   complaint_staff()            names of admins, and who can resolve
--   notify_complaint_customer()  send the customer an in-app message
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------

-- Does THIS admin (not the signed-in one) have a permission right now?
-- Same rules as private.has_permission(): their role, plus temporary
-- access that is running now. Inactive admins have nothing.
create or replace function private.admin_has_permission(target_admin_id uuid, permission_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from public.admins as a
      join public.role_permissions as rp on rp.role_id = a.role_id
      join public.permissions as p on p.id = rp.permission_id
      where a.id = target_admin_id
        and a.status = 'active'
        and p.key = permission_key
    )
    or exists (
      select 1
      from public.admins as a
      join public.temporary_access as t on t.admin_id = a.id
      join public.permissions as p on p.id = t.permission_id
      where a.id = target_admin_id
        and a.status = 'active'
        and p.key = permission_key
        and t.revoked_at is null
        and t.starts_at <= now()
        and t.ends_at > now()
    );
$$;

-- Can the signed-in admin work on a complaint assigned to this admin?
-- Yes for the super admin, and for its assignee when they have
-- complaints.resolve.
create or replace function private.can_work_on_complaint(complaint_assignee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- coalesce: an unassigned complaint (null) must give "no", not null.
  select coalesce(
    private.is_super_admin()
    or (
      complaint_assignee_id = (select auth.uid())
      and private.has_permission('complaints.resolve')
    ),
    false
  );
$$;

revoke all on function private.admin_has_permission(uuid, text) from public;
revoke all on function private.can_work_on_complaint(uuid) from public;
grant execute on function private.admin_has_permission(uuid, text) to authenticated;
grant execute on function private.can_work_on_complaint(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 2. complaint_activity: what happened to a complaint, newest last.
--    Admins write notes; the database writes the other kinds.
--    Rows are never edited or deleted (they go with the complaint).
-- ---------------------------------------------------------------------
create table public.complaint_activity (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  -- Who did it. Filled in by the database.
  actor_id uuid references public.admins (id) on delete set null,
  -- note               an admin wrote a note (body)
  -- status             the status changed (old_value -> new_value)
  -- assignment         the assignee changed (admin ids, null = nobody)
  -- customer_notified  the customer was sent a message (body = title)
  kind text not null,
  body text,
  old_value text,
  new_value text,
  created_at timestamptz not null default now(),
  constraint complaint_activity_kind_check
    check (kind in ('note', 'status', 'assignment', 'customer_notified')),
  constraint complaint_activity_body_length check (body is null or char_length(body) <= 2000),
  constraint complaint_activity_note_has_body
    check (kind <> 'note' or char_length(btrim(coalesce(body, ''))) >= 1)
);

create index complaint_activity_complaint_id_created_idx
  on public.complaint_activity (complaint_id, created_at);
create index complaint_activity_actor_id_idx on public.complaint_activity (actor_id);

-- The author of a note is always the signed-in admin.
create or replace function private.stamp_complaint_activity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.actor_id := (select auth.uid());
  end if;
  new.created_at := now();
  return new;
end;
$$;

revoke all on function private.stamp_complaint_activity() from public;

create trigger complaint_activity_stamp
before insert on public.complaint_activity
for each row execute function private.stamp_complaint_activity();

-- ---------------------------------------------------------------------
-- 3. admin_notifications: messages for one admin (the bell).
-- ---------------------------------------------------------------------
create table public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  -- Who the message is for.
  admin_id uuid not null references public.admins (id) on delete cascade,
  -- complaint_assigned: a complaint was assigned to this admin
  kind text not null,
  title text not null,
  body text not null default '',
  -- What it is about (so the app can link to it).
  complaint_id uuid references public.complaints (id) on delete cascade,
  -- Who caused it.
  actor_id uuid references public.admins (id) on delete set null,
  -- Null until the admin opens it.
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint admin_notifications_kind_check check (kind in ('complaint_assigned')),
  constraint admin_notifications_title_length check (char_length(title) between 1 and 200),
  constraint admin_notifications_body_length check (char_length(body) <= 1000)
);

-- "My unread messages, newest first."
create index admin_notifications_admin_id_created_idx
  on public.admin_notifications (admin_id, created_at desc);
create index admin_notifications_unread_idx
  on public.admin_notifications (admin_id) where read_at is null;
create index admin_notifications_complaint_id_idx on public.admin_notifications (complaint_id);
create index admin_notifications_actor_id_idx on public.admin_notifications (actor_id);

-- ---------------------------------------------------------------------
-- 4. The rules for changing a complaint (runs before every insert and
--    update). Requests without a signed-in admin (the seed, a trusted
--    backend using the service-role key) skip the permission checks.
-- ---------------------------------------------------------------------
create or replace function private.check_complaint_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  assignee_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    assignee_changed := new.assigned_admin_id is not null;
  else
    assignee_changed := new.assigned_admin_id is distinct from old.assigned_admin_id;
  end if;

  -- Only admins who can resolve complaints can be assigned one.
  if assignee_changed
    and new.assigned_admin_id is not null
    and not private.admin_has_permission(new.assigned_admin_id, 'complaints.resolve')
  then
    raise exception 'This admin can''t resolve complaints, so they can''t be assigned one.'
      using errcode = 'P0001';
  end if;

  -- Resolved means something was done: say what. (Only checked when the
  -- status or note changes, so older complaints can still be edited.)
  if new.status = 'resolved'
    and char_length(btrim(coalesce(new.resolution_note, ''))) = 0
    and (
      tg_op = 'INSERT'
      or (new.status, new.resolution_note) is distinct from (old.status, old.resolution_note)
    )
  then
    raise exception 'Write a resolution note before marking the complaint resolved.'
      using errcode = 'P0001';
  end if;

  if me is null then
    return new;
  end if;

  if assignee_changed and not private.has_permission('complaints.assign') then
    raise exception 'You need permission to assign complaints.'
      using errcode = '42501';
  end if;

  -- New complaints are checked by the insert policy (complaints.write).
  if tg_op = 'INSERT' then
    return new;
  end if;

  if (new.title, new.description, new.priority, new.car_id, new.user_id)
    is distinct from (old.title, old.description, old.priority, old.car_id, old.user_id)
    and not private.has_permission('complaints.write')
  then
    raise exception 'You need permission to edit complaint details.'
      using errcode = '42501';
  end if;

  if (new.status, new.resolution_note) is distinct from (old.status, old.resolution_note)
    and not private.can_work_on_complaint(new.assigned_admin_id)
  then
    raise exception 'Only the admin this complaint is assigned to can change its status or resolution note.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.check_complaint_change() from public;

create trigger complaints_check_change
before insert or update on public.complaints
for each row execute function private.check_complaint_change();

-- ---------------------------------------------------------------------
-- 5. After a change: write the history and tell the new assignee.
-- ---------------------------------------------------------------------
create or replace function private.record_complaint_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_name text;
  assignee_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    assignee_changed := new.assigned_admin_id is not null;
  else
    assignee_changed := new.assigned_admin_id is distinct from old.assigned_admin_id;

    if new.status is distinct from old.status then
      insert into public.complaint_activity (complaint_id, kind, old_value, new_value)
      values (new.id, 'status', old.status, new.status);
    end if;
  end if;

  if assignee_changed then
    insert into public.complaint_activity (complaint_id, kind, old_value, new_value)
    values (
      new.id,
      'assignment',
      case when tg_op = 'UPDATE' then old.assigned_admin_id::text end,
      new.assigned_admin_id::text
    );

    -- Tell the new assignee, unless they assigned it to themselves.
    if new.assigned_admin_id is not null and new.assigned_admin_id is distinct from me then
      select coalesce(nullif(a.full_name, ''), a.email) into my_name
      from public.admins as a
      where a.id = me;

      insert into public.admin_notifications (admin_id, kind, title, body, complaint_id, actor_id)
      values (
        new.assigned_admin_id,
        'complaint_assigned',
        'Complaint assigned to you',
        left(new.title, 150) || case when my_name is not null then ' (by ' || my_name || ')' else '' end,
        new.id,
        me
      );
    end if;
  end if;

  return null;
end;
$$;

revoke all on function private.record_complaint_change() from public;

create trigger complaints_record_change
after insert or update on public.complaints
for each row execute function private.record_complaint_change();

-- ---------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------

-- complaints: anyone with one of the three "doing" permissions may send
-- an update; the trigger above decides which columns they may change.
drop policy "Admins with complaints.write can edit complaints" on public.complaints;

create policy "Admins who write, assign or resolve complaints can update them"
on public.complaints for update
to authenticated
using (
  (select private.has_permission('complaints.write'))
  or (select private.has_permission('complaints.assign'))
  or (select private.has_permission('complaints.resolve'))
)
with check (
  (select private.has_permission('complaints.write'))
  or (select private.has_permission('complaints.assign'))
  or (select private.has_permission('complaints.resolve'))
);

-- complaint_activity
alter table public.complaint_activity enable row level security;

create policy "Admins with complaints.read can view complaint activity"
on public.complaint_activity for select
to authenticated
using ((select private.has_permission('complaints.read')));

-- Notes: whoever is working on it, and whoever can assign or edit it.
create policy "Admins involved in a complaint can add notes"
on public.complaint_activity for insert
to authenticated
with check (
  kind = 'note'
  and (
    (select private.has_permission('complaints.write'))
    or (select private.has_permission('complaints.assign'))
    or exists (
      select 1
      from public.complaints as c
      where c.id = complaint_id
        and private.can_work_on_complaint(c.assigned_admin_id)
    )
  )
);

revoke all on public.complaint_activity from anon, authenticated;
grant select on public.complaint_activity to authenticated;
grant insert (complaint_id, kind, body) on public.complaint_activity to authenticated;

-- admin_notifications: each admin sees and marks only their own.
alter table public.admin_notifications enable row level security;

create policy "Admins can view their own notifications"
on public.admin_notifications for select
to authenticated
using (admin_id = (select auth.uid()));

create policy "Admins can mark their own notifications read"
on public.admin_notifications for update
to authenticated
using (admin_id = (select auth.uid()))
with check (admin_id = (select auth.uid()));

revoke all on public.admin_notifications from anon, authenticated;
grant select on public.admin_notifications to authenticated;
grant update (read_at) on public.admin_notifications to authenticated;

-- ---------------------------------------------------------------------
-- 7. complaint_staff(): the admins a complaint page needs to name.
--    Admins without admins.read can't read the admins table, so this
--    gives just names, for everyone who can see complaints.
--    can_resolve = can be picked in "Assigned to".
-- ---------------------------------------------------------------------
create or replace function public.complaint_staff()
returns table (id uuid, full_name text, email text, is_active boolean, can_resolve boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('complaints.read') then
    raise exception 'You need permission to view complaints.' using errcode = '42501';
  end if;

  return query
  select
    a.id,
    a.full_name,
    a.email,
    a.status = 'active',
    private.admin_has_permission(a.id, 'complaints.resolve')
  from public.admins as a
  order by a.full_name, a.email;
end;
$$;

revoke all on function public.complaint_staff() from public, anon;
grant execute on function public.complaint_staff() to authenticated;

-- ---------------------------------------------------------------------
-- 8. notify_complaint_customer(): send the customer who raised the
--    complaint an in-app message, and note it in the history.
--    Allowed for whoever is working on the complaint; they don't also
--    need notifications.write.
-- ---------------------------------------------------------------------
create or replace function public.notify_complaint_customer(
  target_complaint_id uuid,
  message_title text,
  message_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.complaints%rowtype;
  new_notification_id uuid;
begin
  select * into target from public.complaints where id = target_complaint_id;
  if not found then
    raise exception 'This complaint no longer exists.' using errcode = 'P0002';
  end if;

  if not private.can_work_on_complaint(target.assigned_admin_id) then
    raise exception 'Only the admin this complaint is assigned to can contact the customer.'
      using errcode = '42501';
  end if;

  if target.user_id is null then
    raise exception 'This complaint was raised by staff, so there is no customer to notify.'
      using errcode = 'P0001';
  end if;

  insert into public.notifications (title, body, audience, user_id, status, created_by)
  values (btrim(message_title), btrim(message_body), 'single_user', target.user_id, 'sent', (select auth.uid()))
  returning id into new_notification_id;

  insert into public.complaint_activity (complaint_id, kind, body)
  values (target.id, 'customer_notified', btrim(message_title));

  return new_notification_id;
end;
$$;

revoke all on function public.notify_complaint_customer(uuid, text, text) from public, anon;
grant execute on function public.notify_complaint_customer(uuid, text, text) to authenticated;
