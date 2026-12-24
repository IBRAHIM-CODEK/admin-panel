-- =====================================================================
-- Finished complaints are not assigned to anyone
--
-- When a complaint becomes "resolved" or "closed" there is nothing left
-- to do, so it comes off the assignee's list: assigned_admin_id is
-- cleared in the same save. The history still says who finished it
-- ("Admin1 changed the status from Open to Resolved").
--
-- To reopen a finished complaint, an admin with complaints.assign
-- assigns it to someone, who then changes the status back.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Clear the assignee when the status becomes resolved or closed.
--    A separate BEFORE trigger, named so it runs AFTER
--    complaints_check_change (Postgres runs triggers in name order).
--    So the permission checks still see the assignee who did the work.
-- ---------------------------------------------------------------------
create or replace function private.unassign_finished_complaint()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  status_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    status_changed := true;
  else
    status_changed := new.status is distinct from old.status;
  end if;

  if status_changed and new.status in ('resolved', 'closed') then
    new.assigned_admin_id := null;
  end if;

  return new;
end;
$$;
revoke all on function private.unassign_finished_complaint() from public;

create trigger complaints_unassign_when_finished
before insert or update on public.complaints
for each row execute function private.unassign_finished_complaint();

-- ---------------------------------------------------------------------
-- 2. History: don't write a separate "assignment" line when finishing a
--    complaint took it off someone. The status line already says it.
--    (Same function as in 20261224000100_complaint_handling.sql, plus
--    the "finished_now" check.)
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
  finished_now boolean := false;
begin
  if tg_op = 'INSERT' then
    assignee_changed := new.assigned_admin_id is not null;
  else
    assignee_changed := new.assigned_admin_id is distinct from old.assigned_admin_id;

    finished_now := new.status is distinct from old.status
      and new.status in ('resolved', 'closed');

    if new.status is distinct from old.status then
      insert into public.complaint_activity (complaint_id, kind, old_value, new_value)
      values (new.id, 'status', old.status, new.status);
    end if;
  end if;

  if assignee_changed and not finished_now then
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

-- ---------------------------------------------------------------------
-- 3. Complaints that are already finished: take them off everyone's list.
--    The history trigger is paused for this one update so it doesn't add
--    an "unassigned" line (with no admin) to each of them.
-- ---------------------------------------------------------------------
alter table public.complaints disable trigger complaints_record_change;

update public.complaints
set assigned_admin_id = null
where status in ('resolved', 'closed')
  and assigned_admin_id is not null;

alter table public.complaints enable trigger complaints_record_change;
