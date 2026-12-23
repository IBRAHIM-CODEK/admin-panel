-- =====================================================================
-- Notifications for particular app versions.
--
--   * user_devices: one row per installed copy of the customer app,
--     with its platform and version. The app reports itself with
--     public.register_my_device() each time it opens.
--   * app_versions_in_use: how many devices run each version (for the
--     "Send to" list on the Notifications page).
--   * notifications get a new audience, 'app_versions', with the
--     versions to reach (app_versions) and, optionally, one platform
--     (app_platform). The delivery service sends it to every device
--     whose version is in the list.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. user_devices
-- ---------------------------------------------------------------------
create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  -- A random id the app makes once per install, so the same phone
  -- always updates the same row.
  device_key text not null,
  platform text not null,
  -- Like 1.2.3 (major.minor.patch).
  app_version text not null,
  -- Where the delivery service sends push messages. Optional.
  push_token text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint user_devices_device_key_length check (char_length(device_key) between 8 and 200),
  constraint user_devices_platform_check check (platform in ('ios', 'android')),
  constraint user_devices_app_version_format check (app_version ~ '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$'),
  constraint user_devices_push_token_length check (push_token is null or char_length(push_token) <= 4096)
);

create unique index user_devices_device_key_key on public.user_devices (device_key);
create index user_devices_user_id_idx on public.user_devices (user_id);
create index user_devices_version_idx on public.user_devices (app_version, platform);

-- No audit trigger on purpose: the app updates its row every time it
-- opens, which would flood the Logs page.

alter table public.user_devices enable row level security;

-- Admins who can see users, or who write notifications, can see devices.
create policy "Admins can view user devices"
on public.user_devices for select
to authenticated
using (
  (select private.has_permission('users.read'))
  or (select private.has_permission('notifications.write'))
);

-- Nobody writes to the table directly; the app uses the function below.
revoke all on public.user_devices from anon, authenticated;
grant select on public.user_devices to authenticated;

-- ---------------------------------------------------------------------
-- 2. The customer app reports its device and version.
-- Runs as the table owner (security definer) so customers need no
-- rights on the table; it only ever touches the caller's own user.
-- ---------------------------------------------------------------------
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
-- The parameters share names with the columns. Inside this function a
-- bare name means the column; the parameters are written in full
-- (register_my_device.device_key).
#variable_conflict use_column
declare
  my_user_id uuid;
begin
  -- The customer row of whoever is signed in to the app.
  select users.id into my_user_id
  from public.users
  where users.auth_user_id = auth.uid() and users.status = 'active';

  if my_user_id is null then
    raise exception 'Only signed-in customers can register a device.';
  end if;

  -- A new install adds a row; an existing one (same device_key) is
  -- updated, and moves to this customer if someone else used it before.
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

revoke all on function public.register_my_device(text, text, text, text) from public, anon;
grant execute on function public.register_my_device(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. How many devices run each version.
-- security_invoker: the view uses the reader's own rights, so the
-- policy on user_devices above still decides who may see it.
-- ---------------------------------------------------------------------
create view public.app_versions_in_use
with (security_invoker = true) as
select
  devices.app_version,
  devices.platform,
  count(*)::integer as device_count,
  count(distinct devices.user_id)::integer as user_count,
  max(devices.last_seen_at) as last_seen_at
from public.user_devices as devices
group by devices.app_version, devices.platform;

revoke all on public.app_versions_in_use from anon, authenticated;
grant select on public.app_versions_in_use to authenticated;

-- ---------------------------------------------------------------------
-- 4. The new notification audience.
-- ---------------------------------------------------------------------
alter table public.notifications add column app_versions text[];
alter table public.notifications add column app_platform text;

alter table public.notifications drop constraint notifications_audience_target;
alter table public.notifications drop constraint notifications_audience_check;

alter table public.notifications add constraint notifications_audience_check
  check (audience in ('all_users', 'admins', 'single_user', 'app_versions'));

-- Each audience has exactly the extra details it needs:
--   One user      -> user_id
--   App versions  -> app_versions (and maybe app_platform)
--   Everyone else -> none of them
alter table public.notifications add constraint notifications_audience_target check (
  (audience = 'single_user'
    and user_id is not null and app_versions is null and app_platform is null)
  or (audience = 'app_versions'
    and user_id is null and app_versions is not null)
  or (audience in ('all_users', 'admins')
    and user_id is null and app_versions is null and app_platform is null)
);

-- 1 to 20 versions, each like 1.2.3.
alter table public.notifications add constraint notifications_app_versions_format check (
  app_versions is null
  or (
    cardinality(app_versions) between 1 and 20
    and array_to_string(app_versions, ',')
      ~ '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}(,[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4})*$'
  )
);

-- null = both platforms.
alter table public.notifications add constraint notifications_app_platform_check
  check (app_platform is null or app_platform in ('ios', 'android'));

grant insert (app_versions, app_platform) on public.notifications to authenticated;
grant update (app_versions, app_platform) on public.notifications to authenticated;
