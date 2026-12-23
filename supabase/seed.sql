-- =====================================================================
-- Sample data for local development.
--
-- Run automatically by `supabase db reset` (local only). Do NOT run this
-- on a production project.
--
-- Roles and permissions are NOT here: migration 1 creates them, because
-- the app needs them everywhere.
--
-- ---------------------------------------------------------------------
-- Make yourself the first admin
-- ---------------------------------------------------------------------
-- 1. Sign up in the app (or create a user in the Supabase dashboard).
-- 2. In the SQL editor, run this with your email:
--
--    insert into public.admins (id, email, full_name, role_id, status)
--    select u.id, u.email, 'Owner', r.id, 'active'
--    from auth.users as u
--    join public.roles as r on r.name = 'super_admin'
--    where u.email = 'you@example.com'
--    on conflict (id) do update
--      set role_id = excluded.role_id, status = 'active';
--
-- After that, new admins sign up, land on the "access pending" screen,
-- and you approve them on the All Admins page.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Cars
-- ---------------------------------------------------------------------
insert into public.cars (plate_number, make, model, year, color, seats, vin, status) values
  ('FLX-101', 'Toyota',    'Camry Hybrid', 2023, 'White',  5, '4T1B11HK5KU000101', 'available'),
  ('FLX-102', 'Toyota',    'Corolla',      2022, 'Silver', 5, '4T1B11HK5KU000102', 'in_use'),
  ('FLX-103', 'Hyundai',   'Ioniq 5',      2024, 'Grey',   5, 'KM8KRDAF5PU000103', 'in_use'),
  ('FLX-104', 'Kia',       'EV6',          2024, 'Blue',   5, 'KNDC4DLC5P5000104', 'available'),
  ('FLX-105', 'Tesla',     'Model 3',      2023, 'Black',  5, '5YJ3E1EA7PF000105', 'in_use'),
  ('FLX-106', 'Tesla',     'Model Y',      2024, 'White',  5, '7SAYGDEE5PF000106', 'maintenance'),
  ('FLX-107', 'Honda',     'Accord',       2021, 'Red',    5, '1HGCV1F3XMA000107', 'available'),
  ('FLX-108', 'Mazda',     'CX-5',         2022, 'Grey',   5, 'JM3KFBCM5N0000108', 'in_use'),
  ('FLX-109', 'Ford',      'Transit',      2020, 'White', 12, '1FBAX2CM5LKA00109', 'available'),
  ('FLX-110', 'Volkswagen','ID.4',         2023, 'Green',  5, 'WVGDMPE25PP000110', 'inactive'),
  ('FLX-111', 'Nissan',    'Leaf',         2021, 'Blue',   5, '1N4AZ1CP5MC000111', 'available'),
  ('FLX-112', 'BYD',       'Atto 3',       2024, 'Orange', 5, 'LGXCE4CB5P0000112', 'in_use');

-- ---------------------------------------------------------------------
-- Drivers (some linked to a car)
-- ---------------------------------------------------------------------
insert into public.drivers (full_name, email, phone, license_number, license_expiry, car_id, status, rating) values
  ('Ava Thompson',    'ava.thompson@example.com',    '+61 400 000 201', 'DL-200201', '2028-03-31', (select id from public.cars where plate_number = 'FLX-102'), 'active',    4.8),
  ('Noah Williams',   'noah.williams@example.com',   '+61 400 000 202', 'DL-200202', '2027-07-15', (select id from public.cars where plate_number = 'FLX-103'), 'active',    4.6),
  ('Mia Chen',        'mia.chen@example.com',        '+61 400 000 203', 'DL-200203', '2029-01-10', (select id from public.cars where plate_number = 'FLX-105'), 'active',    4.9),
  ('Liam Patel',      'liam.patel@example.com',      '+61 400 000 204', 'DL-200204', '2026-12-31', (select id from public.cars where plate_number = 'FLX-108'), 'active',    4.2),
  ('Zoe Martin',      'zoe.martin@example.com',      '+61 400 000 205', 'DL-200205', '2028-09-30', (select id from public.cars where plate_number = 'FLX-112'), 'active',    4.7),
  ('Ethan Nguyen',    'ethan.nguyen@example.com',    '+61 400 000 206', 'DL-200206', '2027-05-20', null, 'inactive',  3.9),
  ('Chloe Brown',     'chloe.brown@example.com',     '+61 400 000 207', 'DL-200207', '2028-11-11', null, 'pending',   null),
  ('Lucas Garcia',    'lucas.garcia@example.com',    '+61 400 000 208', 'DL-200208', '2025-08-01', null, 'suspended', 2.8),
  ('Isla Wilson',     'isla.wilson@example.com',     '+61 400 000 209', 'DL-200209', '2029-04-04', null, 'pending',   null),
  ('Jack Robinson',   'jack.robinson@example.com',   '+61 400 000 210', 'DL-200210', '2027-02-28', (select id from public.cars where plate_number = 'FLX-107'), 'active',    4.4);

-- ---------------------------------------------------------------------
-- Users (customers)
-- ---------------------------------------------------------------------
insert into public.users (full_name, email, phone, city, status, verification_status, created_at) values
  ('Olivia Smith',    'olivia.smith@example.com',    '+61 411 000 001', 'Sydney',    'active',    'verified', now() - interval '58 days'),
  ('James Jones',     'james.jones@example.com',     '+61 411 000 002', 'Melbourne', 'active',    'unverified', now() - interval '51 days'),
  ('Charlotte Taylor','charlotte.taylor@example.com','+61 411 000 003', 'Brisbane',  'active',    'unverified', now() - interval '44 days'),
  ('William Lee',     'william.lee@example.com',     '+61 411 000 004', 'Perth',     'suspended', 'unverified', now() - interval '37 days'),
  ('Amelia White',    'amelia.white@example.com',    '+61 411 000 005', 'Adelaide',  'active',    'unverified', now() - interval '29 days'),
  ('Henry Harris',    'henry.harris@example.com',    '+61 411 000 006', 'Sydney',    'active',    'unverified', now() - interval '26 days'),
  ('Sophie Clark',    'sophie.clark@example.com',    '+61 411 000 007', 'Hobart',    'active',    'unverified', now() - interval '23 days'),
  ('Oliver Lewis',    'oliver.lewis@example.com',    '+61 411 000 008', 'Canberra',  'banned',    'unverified', now() - interval '19 days'),
  ('Grace Walker',    'grace.walker@example.com',    '+61 411 000 009', 'Sydney',    'active',    'unverified', now() - interval '16 days'),
  ('Leo Hall',        'leo.hall@example.com',        '+61 411 000 010', 'Melbourne', 'active',    'unverified', now() - interval '13 days'),
  ('Ruby Allen',      'ruby.allen@example.com',      '+61 411 000 011', 'Darwin',    'active',    'unverified', now() - interval '10 days'),
  ('Max Young',       'max.young@example.com',       '+61 411 000 012', 'Brisbane',  'active',    'unverified', now() - interval '8 days'),
  ('Ella King',       'ella.king@example.com',       null,              'Sydney',    'active',    'unverified', now() - interval '5 days'),
  ('Archie Wright',   'archie.wright@example.com',   '+61 411 000 014', 'Perth',     'active',    'unverified', now() - interval '3 days'),
  ('Lily Scott',      'lily.scott@example.com',      '+61 411 000 015', 'Melbourne', 'active',    'unverified', now() - interval '1 days');

-- Extra generated users so pagination has something to page through.
insert into public.users (full_name, email, city, status, created_at)
select
  'Test User ' || n,
  'test.user' || n || '@example.com',
  (array['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide'])[1 + (n % 5)],
  'active',
  -- spread sign-ups over the last 30 days, with more in recent days,
  -- so the dashboard chart shows growth instead of a flat line
  now() - (((n * 13) % 30) * ((n * 13) % 30) / 30) * interval '1 day' - n * interval '37 minutes'
from generate_series(1, 30) as n;

-- ---------------------------------------------------------------------
-- Verification requests. The trigger keeps users.verification_status
-- in step, so pending requests mark their user as 'pending'.
-- ---------------------------------------------------------------------
insert into public.verification_requests (user_id, document_type, document_number, document_url, status) values
  ((select id from public.users where email = 'james.jones@example.com'),     'passport',        'PA1234567', 'https://example.com/docs/passport-james.jpg', 'pending'),
  ((select id from public.users where email = 'charlotte.taylor@example.com'),'driving_license', 'NSW998877', 'https://example.com/docs/licence-charlotte.jpg', 'pending'),
  ((select id from public.users where email = 'amelia.white@example.com'),    'national_id',     'ID5566778', null, 'pending'),
  ((select id from public.users where email = 'henry.harris@example.com'),    'passport',        'PA7654321', 'https://example.com/docs/passport-henry.jpg', 'pending'),
  ((select id from public.users where email = 'olivia.smith@example.com'),    'driving_license', 'NSW112233', 'https://example.com/docs/licence-olivia.jpg', 'approved');

insert into public.verification_requests (user_id, document_type, document_number, status, rejection_reason) values
  ((select id from public.users where email = 'sophie.clark@example.com'), 'national_id', 'ID0001112', 'rejected', 'The photo is blurry. Please upload a clearer picture.');

-- ---------------------------------------------------------------------
-- GPS history: 6 points per active car and driver around Sydney.
-- ---------------------------------------------------------------------
insert into public.car_locations (car_id, latitude, longitude, speed_kmh, recorded_at)
select
  car.id,
  -33.8688 + (random() - 0.5) * 0.2,
  151.2093 + (random() - 0.5) * 0.2,
  round((random() * 70)::numeric, 1),
  now() - (step * interval '10 minutes')
from public.cars as car
cross join generate_series(0, 5) as step
where car.status in ('in_use', 'available');

insert into public.driver_locations (driver_id, latitude, longitude, speed_kmh, recorded_at)
select
  driver.id,
  -33.8688 + (random() - 0.5) * 0.2,
  151.2093 + (random() - 0.5) * 0.2,
  round((random() * 70)::numeric, 1),
  now() - (step * interval '10 minutes')
from public.drivers as driver
cross join generate_series(0, 5) as step
where driver.status = 'active';

-- ---------------------------------------------------------------------
-- Complaints about cars and drivers
-- ---------------------------------------------------------------------
insert into public.complaints (subject_type, car_id, user_id, title, description, priority, status, created_at) values
  ('car', (select id from public.cars where plate_number = 'FLX-102'), (select id from public.users where email = 'olivia.smith@example.com'),
   'Air conditioning not working', 'The AC only blew warm air for the whole trip.', 'medium', 'open', now() - interval '2 days'),
  ('car', (select id from public.cars where plate_number = 'FLX-105'), (select id from public.users where email = 'grace.walker@example.com'),
   'Strong smell inside the car', 'Smelled of smoke even though the car is non-smoking.', 'low', 'in_progress', now() - interval '6 days'),
  ('car', (select id from public.cars where plate_number = 'FLX-106'), (select id from public.users where email = 'leo.hall@example.com'),
   'Warning light on dashboard', 'A brake warning light came on halfway through the ride.', 'urgent', 'open', now() - interval '1 days'),
  ('car', (select id from public.cars where plate_number = 'FLX-108'), (select id from public.users where email = 'max.young@example.com'),
   'Seat belt stuck', 'Rear left seat belt would not come out.', 'high', 'resolved', now() - interval '17 days');

insert into public.complaints (subject_type, driver_id, user_id, title, description, priority, status, created_at) values
  ('driver', (select id from public.drivers where email = 'liam.patel@example.com'), (select id from public.users where email = 'ella.king@example.com'),
   'Driver took a longer route', 'The trip took 20 minutes longer than the app estimate.', 'medium', 'open', now() - interval '4 days'),
  ('driver', (select id from public.drivers where email = 'lucas.garcia@example.com'), (select id from public.users where email = 'james.jones@example.com'),
   'Rude behaviour', 'The driver was rude when asked to turn the music down.', 'high', 'in_progress', now() - interval '9 days'),
  ('driver', (select id from public.drivers where email = 'noah.williams@example.com'), (select id from public.users where email = 'ruby.allen@example.com'),
   'Late pickup', 'Driver arrived 15 minutes after the pickup time.', 'low', 'closed', now() - interval '24 days');

-- Extra generated complaints over the last 30 days, so the dashboard
-- charts have something to show. Even numbers are about a car, odd
-- numbers about a driver.
insert into public.complaints (subject_type, car_id, driver_id, user_id, title, description, priority, status, created_at)
select
  case when n % 2 = 0 then 'car' else 'driver' end,
  case when n % 2 = 0 then (select id from public.cars order by plate_number offset (n % 12) limit 1) end,
  case when n % 2 = 1 then (select id from public.drivers order by email offset (n % 10) limit 1) end,
  (select id from public.users order by email offset (n % 45) limit 1),
  case when n % 2 = 0
    then (array['Dirty interior', 'Car arrived late', 'Phone charger broken', 'Bumpy ride'])[1 + (n % 4)]
    else (array['Unsafe driving', 'Wrong pickup spot', 'Driver on the phone', 'Cancelled at the last minute'])[1 + (n % 4)]
  end,
  'Sample complaint for testing the dashboard.',
  (array['low', 'medium', 'medium', 'high', 'urgent'])[1 + (n % 5)],
  (array['open', 'in_progress', 'resolved', 'closed', 'resolved'])[1 + (n % 5)],
  now() - ((n * 11) % 30) * interval '1 day' - n * interval '53 minutes'
from generate_series(1, 25) as n;

-- ---------------------------------------------------------------------
-- Car queries
-- ---------------------------------------------------------------------
insert into public.car_queries (car_id, user_id, subject, message, status) values
  ((select id from public.cars where plate_number = 'FLX-109'), (select id from public.users where email = 'archie.wright@example.com'),
   'Can the van take 10 passengers?', 'We are a group of 10 going to the airport. Is the Transit available on Friday?', 'open'),
  ((select id from public.cars where plate_number = 'FLX-103'), (select id from public.users where email = 'lily.scott@example.com'),
   'Child seat available?', 'Does this car have a child seat for a 3 year old?', 'open'),
  (null, (select id from public.users where email = 'charlotte.taylor@example.com'),
   'Electric cars only?', 'Can I choose to only be matched with electric cars?', 'open');

insert into public.car_queries (car_id, user_id, subject, message, status, answer) values
  ((select id from public.cars where plate_number = 'FLX-105'), (select id from public.users where email = 'olivia.smith@example.com'),
   'Is there a phone charger?', 'Does the Model 3 have USB-C charging for passengers?', 'answered',
   'Yes, there are two USB-C ports in the back.');

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------
insert into public.notifications (title, body, audience, status) values
  ('Holiday surge pricing', 'Prices may be higher between 24 and 26 December.', 'all_users', 'sent'),
  ('New safety checklist', 'Please complete the new vehicle safety checklist before each shift.', 'all_drivers', 'sent'),
  ('Weekend maintenance', 'The admin panel will be read-only on Sunday from 2am to 4am.', 'admins', 'draft');

insert into public.notifications (title, body, audience, user_id, status) values
  ('Your ID was approved', 'Thanks Olivia, your identity is now verified.', 'single_user',
   (select id from public.users where email = 'olivia.smith@example.com'), 'sent');
