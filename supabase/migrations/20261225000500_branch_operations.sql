-- =====================================================================
-- Branch operations: what a real rental branch needs.
--
-- 1. branches: a manager, an email, parking spaces, whether cars can be
--    dropped off after hours (key box), and a one-way fee.
-- 2. branch_hours: opening hours per weekday. Bookings can still be made
--    outside them (an admin may arrange it), but the booking form warns,
--    using public.check_booking_branch_hours().
-- 3. One-way rentals: when a car is returned to another branch, that
--    branch's one-way fee is added as an automatic charge at handover,
--    and the car moves to the return branch when it comes back.
-- 4. car_transfers: moving cars between branches (planned -> in transit
--    -> arrived). The car's branch changes when it arrives. Transfers
--    are never deleted: cancel instead.
--
-- Times are Sydney time, where the business is based.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. branches
-- ---------------------------------------------------------------------
alter table public.branches
  add column manager_id uuid references public.admins (id) on delete set null,
  add column email text,
  -- How many cars fit. null = not recorded.
  add column parking_spaces integer,
  -- Customers can return cars outside opening hours (key drop box).
  add column after_hours_return boolean not null default false,
  -- Charged when a car is returned here from another branch.
  add column one_way_fee numeric(10, 2) not null default 0,
  add constraint branches_email_format check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add constraint branches_parking_spaces_range check (parking_spaces is null or parking_spaces between 0 and 5000),
  add constraint branches_one_way_fee_range check (one_way_fee between 0 and 10000);

create index branches_manager_id_idx on public.branches (manager_id);

-- ---------------------------------------------------------------------
-- 2. branch_hours
-- ---------------------------------------------------------------------
create table public.branch_hours (
  branch_id uuid not null references public.branches (id) on delete cascade,
  -- 1 = Monday ... 7 = Sunday
  weekday smallint not null,
  -- Both empty = closed that day.
  opens_at time,
  closes_at time,
  primary key (branch_id, weekday),
  constraint branch_hours_weekday_range check (weekday between 1 and 7),
  constraint branch_hours_both_or_neither check ((opens_at is null) = (closes_at is null)),
  constraint branch_hours_closes_after_opens check (closes_at is null or closes_at > opens_at)
);

create trigger branch_hours_audit after insert or update or delete on public.branch_hours
for each row execute function private.log_row_change();

alter table public.branch_hours enable row level security;

create policy "Admins with branches.read can view branch hours"
on public.branch_hours for select
to authenticated
using ((select private.has_permission('branches.read')));

-- Written only by set_branch_hours().
revoke all on public.branch_hours from anon, authenticated;
grant select on public.branch_hours to authenticated;

-- Replace a branch's opening hours. hours is a list of 7 days:
--   [{"weekday": 1, "opens_at": "08:00", "closes_at": "18:00"},
--    {"weekday": 7, "opens_at": null, "closes_at": null}, ...]
-- An empty list removes the hours (no opening-hours warnings).
create or replace function public.set_branch_hours(target_branch_id uuid, hours jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  day jsonb;
begin
  if not private.has_permission('branches.write') then
    raise exception 'You can''t change branches.' using errcode = '42501';
  end if;
  if jsonb_typeof(hours) <> 'array' then
    raise exception 'Send the hours as a list.';
  end if;
  if jsonb_array_length(hours) not in (0, 7) then
    raise exception 'Send all 7 days, or none to remove the hours.';
  end if;

  delete from public.branch_hours where branch_id = target_branch_id;
  for day in select * from jsonb_array_elements(hours) loop
    insert into public.branch_hours (branch_id, weekday, opens_at, closes_at)
    values (target_branch_id, (day ->> 'weekday')::smallint,
      nullif(day ->> 'opens_at', '')::time, nullif(day ->> 'closes_at', '')::time);
  end loop;
end;
$$;

revoke all on function public.set_branch_hours(uuid, jsonb) from public, anon;
grant execute on function public.set_branch_hours(uuid, jsonb) to authenticated;

-- Why a pickup or return at this time doesn't fit the branch's hours,
-- or null when it does (or the branch has no hours set).
create or replace function private.branch_hours_problem(target_branch_id uuid, at_time timestamptz, is_return boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  branch_row public.branches%rowtype;
  local_time timestamp := at_time at time zone 'Australia/Sydney';
  day_row public.branch_hours%rowtype;
  day_name text := trim(to_char(at_time at time zone 'Australia/Sydney', 'Day'));
begin
  select * into branch_row from public.branches where id = target_branch_id;
  if not found then
    return null;
  end if;
  if is_return and branch_row.after_hours_return then
    return null;
  end if;
  if not exists (select 1 from public.branch_hours where branch_id = target_branch_id) then
    return null;
  end if;

  select * into day_row from public.branch_hours
  where branch_id = target_branch_id and weekday = extract(isodow from local_time);
  if not found or day_row.opens_at is null then
    return branch_row.name || ' is closed on ' || day_name || 's.';
  end if;
  if local_time::time < day_row.opens_at or local_time::time > day_row.closes_at then
    return branch_row.name || ' is open ' || to_char(day_row.opens_at, 'HH24:MI') || '–'
      || to_char(day_row.closes_at, 'HH24:MI') || ' Sydney time on ' || day_name || 's.';
  end if;
  return null;
end;
$$;

revoke all on function private.branch_hours_problem(uuid, timestamptz, boolean) from public;

-- For the booking form: the opening-hours problems with these times
-- (an empty list when everything fits).
create or replace function public.check_booking_branch_hours(
  pickup_branch uuid,
  pickup timestamptz,
  return_branch uuid,
  return_by timestamptz
)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  problems text[] := '{}';
  problem text;
begin
  if not private.has_permission('bookings.read') then
    raise exception 'You can''t see bookings.' using errcode = '42501';
  end if;
  problem := private.branch_hours_problem(pickup_branch, pickup, false);
  if problem is not null then
    problems := problems || ('Pickup: ' || problem);
  end if;
  problem := private.branch_hours_problem(return_branch, return_by, true);
  if problem is not null then
    problems := problems || ('Return: ' || problem);
  end if;
  return problems;
end;
$$;

revoke all on function public.check_booking_branch_hours(uuid, timestamptz, uuid, timestamptz) from public, anon;
grant execute on function public.check_booking_branch_hours(uuid, timestamptz, uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------
-- 3. One-way rentals
-- ---------------------------------------------------------------------
alter table public.booking_charges drop constraint booking_charges_kind_check;
alter table public.booking_charges add constraint booking_charges_kind_check check (kind in
  ('late_return', 'fuel', 'extra_km', 'cleaning', 'damage', 'traffic_fine', 'toll', 'one_way', 'other'));

create or replace function private.handle_one_way_rental()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fee numeric;
  return_branch_name text;
begin
  -- Handed over: add the return branch's one-way fee.
  if new.status = 'active' and old.status <> 'active'
    and new.return_branch_id <> new.pickup_branch_id then
    select branch.one_way_fee, branch.name into fee, return_branch_name
    from public.branches as branch where branch.id = new.return_branch_id;
    if fee > 0 then
      -- hand_over_car() has flux.rental_step on, so the charge is marked automatic.
      insert into public.booking_charges (booking_id, kind, description, amount, is_automatic)
      values (new.id, 'one_way', 'One-way rental: returned to ' || return_branch_name, fee, true);
    end if;
  end if;

  -- Back: the car now lives at the return branch.
  if new.status = 'completed' and old.status <> 'completed' then
    update public.cars
    set branch_id = new.return_branch_id
    where id = new.car_id and branch_id is distinct from new.return_branch_id;
  end if;

  return null;
end;
$$;

revoke all on function private.handle_one_way_rental() from public;

create trigger bookings_one_way
after update of status on public.bookings
for each row execute function private.handle_one_way_rental();

-- ---------------------------------------------------------------------
-- 4. car_transfers
-- ---------------------------------------------------------------------
create table public.car_transfers (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete restrict,
  -- Filled in by the database from the car's branch.
  from_branch_id uuid references public.branches (id) on delete restrict,
  to_branch_id uuid not null references public.branches (id) on delete restrict,
  --  planned     -> in_transit -> arrived
  --  planned / in_transit -> cancelled
  status text not null default 'planned',
  planned_for date,
  departed_at timestamptz,
  arrived_at timestamptz,
  notes text,
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint car_transfers_status_check check (status in ('planned', 'in_transit', 'arrived', 'cancelled')),
  constraint car_transfers_different_branches check (from_branch_id is distinct from to_branch_id),
  constraint car_transfers_notes_length check (notes is null or char_length(notes) <= 500)
);

-- A car can only be on one open transfer at a time.
create unique index car_transfers_one_open_per_car on public.car_transfers (car_id)
  where status in ('planned', 'in_transit');
create index car_transfers_from_branch_idx on public.car_transfers (from_branch_id, status);
create index car_transfers_to_branch_idx on public.car_transfers (to_branch_id, status);
create index car_transfers_created_by_idx on public.car_transfers (created_by);

create trigger car_transfers_set_updated_at
before update on public.car_transfers
for each row execute function private.set_updated_at();

create trigger car_transfers_audit after insert or update or delete on public.car_transfers
for each row execute function private.log_row_change();

create or replace function private.check_car_transfer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  car_status text;
  clash_number text;
  clash_branch text;
begin
  -- A car with a booking still to be picked up elsewhere can't be moved
  -- away from it (checked when planning and when the car leaves).
  if tg_op = 'INSERT' or (new.status = 'in_transit' and old.status = 'planned') then
    select booking.booking_number, branch.name into clash_number, clash_branch
    from public.bookings as booking
    join public.branches as branch on branch.id = booking.pickup_branch_id
    where booking.car_id = new.car_id
      and booking.status in ('pending', 'confirmed')
      and booking.pickup_branch_id <> new.to_branch_id
    order by booking.pickup_at
    limit 1;
    if clash_number is not null then
      raise exception 'This car is booked for pickup at % (%). Change that booking first.', clash_branch, clash_number;
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
    select car.branch_id, car.status into new.from_branch_id, car_status
    from public.cars as car where car.id = new.car_id;
    if car_status = 'inactive' then
      raise exception 'This car is inactive.';
    end if;
    if new.from_branch_id = new.to_branch_id then
      raise exception 'The car is already at that branch.';
    end if;
    if not (select branch.is_active from public.branches as branch where branch.id = new.to_branch_id) then
      raise exception 'Pick an open branch.';
    end if;
    new.status := 'planned';
    return new;
  end if;

  if new.car_id <> old.car_id or new.to_branch_id <> old.to_branch_id
    or new.from_branch_id is distinct from old.from_branch_id then
    raise exception 'Cancel this transfer and plan a new one to change the car or branch.';
  end if;

  if new.status <> old.status then
    if old.status in ('arrived', 'cancelled') then
      raise exception 'This transfer is finished.';
    end if;
    if new.status = 'in_transit' then
      if old.status <> 'planned' then
        raise exception 'Only a planned transfer can leave.';
      end if;
      select car.status into car_status from public.cars as car where car.id = new.car_id;
      if car_status = 'in_use' then
        raise exception 'The car is out with a customer.';
      end if;
      new.departed_at := now();
    elsif new.status = 'arrived' then
      if old.status <> 'in_transit' then
        raise exception 'Mark the transfer as left first.';
      end if;
      new.arrived_at := now();
      update public.cars set branch_id = new.to_branch_id where id = new.car_id;
    elsif new.status = 'planned' then
      raise exception 'A transfer can''t go back to planned.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.check_car_transfer() from public;

create trigger car_transfers_check
before insert or update on public.car_transfers
for each row execute function private.check_car_transfer();

alter table public.car_transfers enable row level security;

create policy "Admins with cars.read can view transfers"
on public.car_transfers for select
to authenticated
using ((select private.has_permission('cars.read')));

create policy "Admins with cars.write can plan transfers"
on public.car_transfers for insert
to authenticated
with check ((select private.has_permission('cars.write')));

create policy "Admins with cars.write can update transfers"
on public.car_transfers for update
to authenticated
using ((select private.has_permission('cars.write')))
with check ((select private.has_permission('cars.write')));

-- No delete: cancel a transfer instead.
revoke all on public.car_transfers from anon, authenticated;
grant select on public.car_transfers to authenticated;
grant insert (car_id, to_branch_id, planned_for, notes) on public.car_transfers to authenticated;
grant update (status, planned_for, notes) on public.car_transfers to authenticated;
