-- =====================================================================
-- Migration 4: audit log
--
-- Every insert, update and delete on the main tables is written to
-- public.audit_logs by a trigger. Admins with 'logs.read' can view the
-- log, and NOBODY can edit or delete it from the app.
-- =====================================================================

create table public.audit_logs (
  id bigint generated always as identity primary key,
  -- No foreign key on actor_id: the log must survive if the admin is removed.
  actor_id uuid,
  actor_email text,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now(),
  constraint audit_logs_action_check check (action in ('insert', 'update', 'delete'))
);

create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_table_created_idx on public.audit_logs (table_name, created_at desc);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);

-- ---------------------------------------------------------------------
-- Trigger function that writes one log row per changed row.
-- SECURITY DEFINER so it can insert into audit_logs even though the
-- signed-in admin has no INSERT permission on that table.
-- ---------------------------------------------------------------------
create or replace function private.log_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  row_id text;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  -- Most tables have an "id". role_permissions uses role_id instead.
  row_id := coalesce(row_data ->> 'id', row_data ->> 'role_id');

  insert into public.audit_logs (actor_id, actor_email, action, table_name, record_id, old_data, new_data)
  values (
    (select auth.uid()),
    (select auth.jwt() ->> 'email'),
    lower(tg_op),
    tg_table_name,
    row_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  return null;
end;
$$;

revoke all on function private.log_row_change() from public;

-- Attach the trigger to every table admins can change.
create trigger roles_audit after insert or update or delete on public.roles
for each row execute function private.log_row_change();

create trigger role_permissions_audit after insert or update or delete on public.role_permissions
for each row execute function private.log_row_change();

create trigger admins_audit after insert or update or delete on public.admins
for each row execute function private.log_row_change();

create trigger users_audit after insert or update or delete on public.users
for each row execute function private.log_row_change();

create trigger verification_requests_audit after insert or update or delete on public.verification_requests
for each row execute function private.log_row_change();

create trigger cars_audit after insert or update or delete on public.cars
for each row execute function private.log_row_change();

create trigger drivers_audit after insert or update or delete on public.drivers
for each row execute function private.log_row_change();

create trigger complaints_audit after insert or update or delete on public.complaints
for each row execute function private.log_row_change();

create trigger car_queries_audit after insert or update or delete on public.car_queries
for each row execute function private.log_row_change();

create trigger notifications_audit after insert or update or delete on public.notifications
for each row execute function private.log_row_change();

-- ---------------------------------------------------------------------
-- Row Level Security: read only, and only with 'logs.read'.
-- There are no insert/update/delete policies on purpose.
-- ---------------------------------------------------------------------
alter table public.audit_logs enable row level security;

create policy "Admins with logs.read can view the audit log"
on public.audit_logs for select
to authenticated
using ((select private.has_permission('logs.read')));

revoke all on public.audit_logs from anon;
revoke all on public.audit_logs from authenticated;
grant select on public.audit_logs to authenticated;
