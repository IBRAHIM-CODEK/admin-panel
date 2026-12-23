-- =====================================================================
-- 1. Admins add verification requests for customers.
--    Admins could already insert them (verification.review), but an
--    insert could set itself straight to "approved" with no reviewer.
--    Now every new request starts as pending; approving or rejecting
--    is always a separate step, stamped with who did it.
--
-- 2. A branch's cars are picked on the branch form.
--    public.set_branch_cars() moves the picked cars to the branch and
--    takes the others off it, in one step.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. New verification requests start as pending.
-- ---------------------------------------------------------------------
create or replace function private.start_verification_as_pending()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.status := 'pending';
  new.rejection_reason := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$$;

revoke all on function private.start_verification_as_pending() from public;

create trigger verification_requests_start_pending
before insert on public.verification_requests
for each row execute function private.start_verification_as_pending();

-- ---------------------------------------------------------------------
-- 2. Pick a branch's cars.
-- security invoker: runs with the admin's own rights, so the normal
-- rules on cars apply (cars.write to change them, a reason for the
-- change, which the audit log keeps for every car moved).
-- ---------------------------------------------------------------------
create or replace function public.set_branch_cars(target_branch_id uuid, car_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Without this check the updates below would quietly change nothing.
  if not (select private.has_permission('cars.write')) then
    raise exception 'You need permission to edit cars to change a branch''s cars.';
  end if;

  if not exists (select 1 from public.branches where branches.id = target_branch_id) then
    raise exception 'This branch doesn''t exist.';
  end if;

  -- Cars taken off this branch have no home branch until given one.
  update public.cars
  set branch_id = null
  where cars.branch_id = target_branch_id
    and not (cars.id = any (car_ids));

  -- Picked cars move here (from another branch, or from none).
  update public.cars
  set branch_id = target_branch_id
  where cars.id = any (car_ids)
    and cars.branch_id is distinct from target_branch_id;
end;
$$;

revoke all on function public.set_branch_cars(uuid, uuid[]) from public, anon;
grant execute on function public.set_branch_cars(uuid, uuid[]) to authenticated;
