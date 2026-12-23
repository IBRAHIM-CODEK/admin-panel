-- =====================================================================
-- A reason for every change
--
-- When an admin updates or deletes anything, the app asks why and sends
-- the answer in the "x-change-reason" request header. The audit trigger
-- saves it in audit_logs.reason, next to the change.
--
-- The database also refuses an admin's update or delete that has no
-- reason, so nothing slips through if a screen forgets to ask.
-- That only applies to rows the admin changes directly: rows changed as
-- a side effect (a car becoming "in use" when a booking is handed over,
-- rows removed along with a deleted role) are logged with the same
-- reason but never refused.
-- Inserts don't need a reason. Changes made by the database itself,
-- the Edge Function or migrations (no signed-in admin) don't either.
-- =====================================================================

alter table public.audit_logs add column reason text;

alter table public.audit_logs
  add constraint audit_logs_reason_length check (reason is null or char_length(reason) <= 500);

-- ---------------------------------------------------------------------
-- The reason sent with the current request, or null.
-- Headers can only carry plain ASCII, so the app sends the text as
-- base64 of its UTF-8 bytes; this turns it back into text.
-- ---------------------------------------------------------------------
create or replace function private.change_reason()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  encoded text;
  reason text;
begin
  encoded := nullif(current_setting('request.headers', true), '')::json ->> 'x-change-reason';
  if encoded is null or encoded = '' then
    return null;
  end if;

  reason := btrim(convert_from(decode(encoded, 'base64'), 'UTF8'));
  if reason = '' then
    return null;
  end if;
  return left(reason, 500);
exception
  -- Not valid base64 / UTF-8: treat it as no reason.
  when others then
    return null;
end;
$$;

revoke all on function private.change_reason() from public;
grant execute on function private.change_reason() to authenticated;

-- ---------------------------------------------------------------------
-- The audit trigger, now with the reason (and the rule above).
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
  reason text;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  -- Most tables have an "id". role_permissions uses role_id instead.
  row_id := coalesce(row_data ->> 'id', row_data ->> 'role_id');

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
    lower(tg_op),
    tg_table_name,
    row_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end,
    reason
  );

  return null;
end;
$$;

-- Find log entries by what was written in the reason.
create index audit_logs_reason_search_idx on public.audit_logs using gin (reason extensions.gin_trgm_ops);
