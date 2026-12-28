-- =====================================================================
-- Tell customers when staff confirm or cancel their booking
--
-- Before, the customer only found out by opening the booking on the
-- website. Now the database puts a message in their inbox (the bell and
-- the Messages page on the website) in the same save as the change:
--
--   1. notifications.booking_id: the booking a message is about.
--   2. A trigger on bookings that writes the message.
--   3. site_my_inbox() also returns booking_id, so the website can link
--      to the booking.
--
-- The messages have no dates, times or prices in them. Those are shown
-- on the booking's page, in the business's own format.
--
-- This is an in-app message. No email or text message is sent.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. The booking a message is about (null for all other messages).
--    Admins can't fill it in: there is no insert/update grant for it.
-- ---------------------------------------------------------------------
alter table public.notifications
  add column booking_id uuid references public.bookings (id) on delete set null;

create index notifications_booking_id_idx on public.notifications (booking_id);

-- ---------------------------------------------------------------------
-- 2. Write the message
--    security definer: staff who run bookings don't also need the
--    notifications.write permission.
-- ---------------------------------------------------------------------
create or replace function private.message_customer_about_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_login uuid;
  car_name text;
  branch_name text;
  message_title text;
  message_body text;
begin
  select customer.auth_user_id into customer_login
  from public.users as customer
  where customer.id = new.user_id;

  -- No website login (entered at the desk): there is no inbox to read.
  -- The customer made the change themselves: they already know.
  if customer_login is null or customer_login = (select auth.uid()) then
    return null;
  end if;

  select car.make || ' ' || car.model into car_name
  from public.cars as car
  where car.id = new.car_id;

  select branch.name into branch_name
  from public.branches as branch
  where branch.id = new.pickup_branch_id;

  if new.status = 'confirmed' then
    message_title := 'Booking ' || new.booking_number || ' is confirmed';
    message_body := 'Your ' || car_name || ' is booked. Pickup branch: ' || branch_name
      || '. Bring your driving licence. Open the booking to see the times and address.';
  else
    message_title := 'Booking ' || new.booking_number || ' was cancelled';
    message_body := 'We cancelled your booking for the ' || car_name || '. Reason: '
      || new.cancel_reason || E'\n\nIf you have questions, contact the branch: ' || branch_name || '.';
  end if;

  insert into public.notifications
    (title, body, audience, user_id, booking_id, status, created_by)
  values (
    left(message_title, 120),
    left(message_body, 2000),
    'single_user',
    new.user_id,
    new.id,
    'sent',
    -- The admin who did it; null when no admin is signed in.
    (select admin.id from public.admins as admin where admin.id = (select auth.uid()))
  );

  return null;
end;
$$;

revoke all on function private.message_customer_about_booking() from public;

create trigger bookings_message_customer
after update of status on public.bookings
for each row
when (new.status is distinct from old.status and new.status in ('confirmed', 'cancelled'))
execute function private.message_customer_about_booking();

-- ---------------------------------------------------------------------
-- 3. The customer's inbox. Same as before, plus booking_id.
--    ("create or replace" keeps who may call it.)
-- ---------------------------------------------------------------------
create or replace function public.site_my_inbox()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(true);
  read_at timestamptz;
begin
  select account.inbox_read_at into read_at
  from public.website_accounts as account where account.user_id = customer.id;

  return coalesce((
    select jsonb_agg(item order by (item ->> 'sent_at') desc)
    from (
      select jsonb_build_object(
        'id', message.id,
        'title', message.title,
        'body', message.body,
        'sent_at', message.sent_at,
        'is_new', read_at is null or message.sent_at > read_at,
        'booking_id', message.booking_id
      ) as item
      from public.notifications as message
      where message.status = 'sent'
        and message.deleted_at is null
        and message.sent_at is not null
        and (message.audience = 'all_users'
             or (message.audience = 'single_user' and message.user_id = customer.id))
      order by message.sent_at desc
      limit 50
    ) as latest
  ), '[]'::jsonb);
end;
$$;
