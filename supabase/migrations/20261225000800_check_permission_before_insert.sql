-- =====================================================================
-- Security fix P-1 (see docs/security-review.md).
--
-- The problem: Postgres runs "before insert" triggers BEFORE it checks
-- the Row Level Security policy. Ten tables have such triggers that run
-- with the owner's rights (security definer), so when anyone signed in,
-- even a customer of the Flux app, tried to add a row, those triggers
-- ran first and the row was only refused after. That let a customer use
-- up receipt numbers (the payments trigger takes the next number) and
-- learn things from the triggers' error messages.
--
-- The fix: one more "before insert" trigger on each of those tables that
-- checks the SAME permission as the table's insert policy, and runs
-- FIRST. Triggers of the same kind run in name order, so its name starts
-- with "a0_" (before the "a_guard_archived_rows" and every other name).
--
-- Trusted callers skip the check, as they skip Row Level Security:
-- migrations, the seed, the service role and our own database functions
-- (which run as the owner and check permissions themselves).
-- =====================================================================

create or replace function private.require_insert_permission()
returns trigger
language plpgsql
-- Runs with the caller's rights, so current_user is the API role.
security invoker
set search_path = ''
as $$
declare
  -- Passed in by each trigger below, e.g. 'payments.write'.
  permission_key text := tg_argv[0];
begin
  -- Only the API roles are checked; everyone else is trusted (see above).
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if current_user = 'anon' then
    raise exception 'You don''t have permission to add this.' using errcode = '42501';
  end if;
  if not private.has_permission(permission_key) then
    raise exception 'You don''t have permission to add this.' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Each permission is the one in that table's insert policy.
create trigger a0_check_insert_permission
before insert on public.bookings
for each row execute function private.require_insert_permission('bookings.write');

create trigger a0_check_insert_permission
before insert on public.booking_charges
for each row execute function private.require_insert_permission('bookings.write');

create trigger a0_check_insert_permission
before insert on public.payments
for each row execute function private.require_insert_permission('payments.write');

create trigger a0_check_insert_permission
before insert on public.car_transfers
for each row execute function private.require_insert_permission('cars.write');

create trigger a0_check_insert_permission
before insert on public.staff
for each row execute function private.require_insert_permission('staff.write');

create trigger a0_check_insert_permission
before insert on public.traffic_fines
for each row execute function private.require_insert_permission('fines.write');

create trigger a0_check_insert_permission
before insert on public.verification_documents
for each row execute function private.require_insert_permission('verification.review');

create trigger a0_check_insert_permission
before insert on public.complaints
for each row execute function private.require_insert_permission('complaints.write');

create trigger a0_check_insert_permission
before insert on public.maintenance_records
for each row execute function private.require_insert_permission('maintenance.write');

create trigger a0_check_insert_permission
before insert on public.pricing_rules
for each row execute function private.require_insert_permission('pricing.manage');
