-- =====================================================================
-- Customers whose account is on hold can still make a complaint
--
-- site_raise_complaint refused accounts on hold (status 'suspended').
-- Staff often put an account on hold after something went wrong with a
-- rental (an unpaid charge, damage), which is exactly when the customer
-- may need to complain. Making a complaint should always be possible
-- (AS 10002:2022, see the website's complaints policy), so the function
-- now lets them through. Closed accounts are still refused (they are
-- told to contact Flux), and the limit of 5 open complaints still
-- stops flooding.
--
-- The only change from 20261226000100_customer_website.sql is
-- require_website_customer(true) instead of (false). "create or
-- replace" keeps the function's grants.
-- =====================================================================

create or replace function public.site_raise_complaint(target_booking_id uuid, title text, description text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- true: accounts on hold may complain too.
  customer public.users := private.require_website_customer(true);
  booking public.bookings;
  clean_title text := btrim(coalesce(site_raise_complaint.title, ''));
  clean_description text := btrim(coalesce(site_raise_complaint.description, ''));
  new_id uuid;
begin
  select * into booking from public.bookings as mine
  where mine.id = target_booking_id and mine.user_id = customer.id;
  if booking.id is null then
    raise exception 'Pick one of your bookings.' using errcode = 'P0001';
  end if;
  if char_length(clean_title) < 3 or char_length(clean_title) > 150 then
    raise exception 'Give the complaint a short title (3 to 150 characters).' using errcode = 'P0001';
  end if;
  if char_length(clean_description) < 10 or char_length(clean_description) > 3000 then
    raise exception 'Tell us what happened (10 to 3000 characters).' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.complaints as complaint
    where complaint.user_id = customer.id and complaint.status in ('open', 'in_progress')
      and complaint.deleted_at is null
  ) >= 5 then
    raise exception 'You have 5 open complaints. Wait for an answer before raising another.'
      using errcode = 'P0001';
  end if;

  insert into public.complaints (car_id, user_id, booking_id, title, description, priority, status)
  values (booking.car_id, customer.id, booking.id, clean_title, clean_description, 'medium', 'open')
  returning complaints.id into new_id;

  perform private.log_customer_activity(customer.id, 'complaint_raised',
    'Complained about ' || booking.booking_number || ': ' || clean_title, booking.id);
  perform private.notify_admins_with('complaints.assign', 'website_complaint',
    'New complaint: ' || clean_title,
    customer.full_name || ' raised a complaint about booking ' || booking.booking_number
      || ' on the website. Assign it to someone.',
    about_complaint => new_id);

  return new_id;
end;
$$;
