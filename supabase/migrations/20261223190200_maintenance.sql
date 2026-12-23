-- =====================================================================
-- Maintenance: services, repairs, inspections and other work on a car,
-- with what it cost. Starting the work marks the car "maintenance";
-- finishing it marks the car "available" again.
-- =====================================================================

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  kind text not null,
  description text not null,
  status text not null default 'scheduled',
  scheduled_for date not null,
  -- Filled in by the database when the status becomes 'completed'.
  completed_at timestamptz,
  cost numeric(10, 2),
  odometer_km integer,
  -- The admin who added it. Filled in by the database.
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint maintenance_kind_check
    check (kind in ('service', 'repair', 'inspection', 'tyres', 'cleaning')),
  constraint maintenance_description_length check (char_length(description) between 3 and 1000),
  constraint maintenance_status_check
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  constraint maintenance_cost_range check (cost is null or cost between 0 and 1000000),
  constraint maintenance_odometer_range check (odometer_km is null or odometer_km between 0 and 2000000)
);

create index maintenance_car_id_idx on public.maintenance_records (car_id, scheduled_for desc);
create index maintenance_status_idx on public.maintenance_records (status, scheduled_for);
create index maintenance_created_by_idx on public.maintenance_records (created_by);

create trigger maintenance_records_set_updated_at
before update on public.maintenance_records
for each row execute function private.set_updated_at();

create trigger maintenance_records_audit after insert or update or delete on public.maintenance_records
for each row execute function private.log_row_change();

-- Who added it, and when it was finished.
-- security definer: it looks up the signed-in admin in public.admins.
create or replace function private.stamp_maintenance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  end if;
  if new.status = 'completed' and new.completed_at is null then
    new.completed_at := now();
  end if;
  if new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_maintenance() from public;

create trigger maintenance_records_stamp
before insert or update on public.maintenance_records
for each row execute function private.stamp_maintenance();

-- Keep the car's status in step with the work:
--   work started -> car "maintenance";  work finished -> car "available".
-- A car that is rented out right now is left alone.
-- security definer: mechanics can log work without cars.write.
create or replace function private.sync_car_with_maintenance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status then
    return null;
  end if;

  if new.status = 'in_progress' then
    update public.cars
    set status = 'maintenance'
    where id = new.car_id and status = 'available';
  end if;

  if new.status = 'completed' then
    update public.cars
    set status = 'available'
    where id = new.car_id and status = 'maintenance';

    if new.odometer_km is not null then
      update public.cars
      set odometer_km = greatest(odometer_km, new.odometer_km)
      where id = new.car_id;
    end if;
  end if;

  return null;
end;
$$;

revoke all on function private.sync_car_with_maintenance() from public;

create trigger maintenance_records_sync_car
after insert or update of status on public.maintenance_records
for each row execute function private.sync_car_with_maintenance();

alter table public.maintenance_records enable row level security;

create policy "Admins with maintenance.read can view maintenance"
on public.maintenance_records for select
to authenticated
using ((select private.has_permission('maintenance.read')));

create policy "Admins with maintenance.write can add maintenance"
on public.maintenance_records for insert
to authenticated
with check ((select private.has_permission('maintenance.write')));

create policy "Admins with maintenance.write can edit maintenance"
on public.maintenance_records for update
to authenticated
using ((select private.has_permission('maintenance.write')))
with check ((select private.has_permission('maintenance.write')));

create policy "Admins with maintenance.write can delete maintenance"
on public.maintenance_records for delete
to authenticated
using ((select private.has_permission('maintenance.write')));

revoke all on public.maintenance_records from anon, authenticated;
grant select, delete on public.maintenance_records to authenticated;
grant insert (car_id, kind, description, status, scheduled_for, cost, odometer_km)
  on public.maintenance_records to authenticated;
grant update (kind, description, status, scheduled_for, cost, odometer_km)
  on public.maintenance_records to authenticated;
