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
-- 1. Create a user in the Supabase dashboard (Authentication -> Users
--    -> Add user), with "Auto confirm user" ticked.
-- 2. In the SQL editor, run this with that email:
--
--    insert into public.admins (id, email, full_name, role_id, status)
--    select u.id, u.email, 'Owner', r.id, 'active'
--    from auth.users as u
--    join public.roles as r on r.name = 'super_admin'
--    where u.email = 'you@example.com'
--    on conflict (id) do update
--      set role_id = excluded.role_id, status = 'active';
--
-- After that, add every other admin on the All admins page.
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

-- Photos for the cars on the customer website (free Unsplash photos,
-- linked from Unsplash's image server; the website asks it for the size
-- it needs). The colours match the photos.
update public.cars as c set image_url = v.url, color = v.color
from (values
  ('FLX-101', 'Grey', 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-102', 'White', 'https://images.unsplash.com/photo-1638618164682-12b986ec2a75?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-103', 'White', 'https://images.unsplash.com/photo-1647418552401-f3958302b72a?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-104', 'Blue', 'https://images.unsplash.com/photo-1721178819979-7ca54a9ee7b5?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-105', 'White', 'https://images.unsplash.com/photo-1771289083523-35928b27b03e?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-107', 'Black', 'https://images.unsplash.com/photo-1634737581963-5a22ba471961?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-108', 'Black', 'https://images.unsplash.com/photo-1743114713466-f12a85992a75?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-109', 'White', 'https://images.unsplash.com/photo-1593914370442-49d414beca24?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-111', 'Black', 'https://images.unsplash.com/photo-1704950774537-d55937a76e84?auto=format&fit=crop&w=1600&q=80'),
  ('FLX-112', 'Blue', 'https://images.unsplash.com/photo-1793002814597-32fed695f754?auto=format&fit=crop&w=1600&q=80')
) as v(plate, color, url)
where c.plate_number = v.plate;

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
-- Every new request starts as pending (the database makes sure of it),
-- so the approved and rejected samples are reviewed after adding them.
-- ---------------------------------------------------------------------
insert into public.verification_requests (user_id, document_type, document_number, document_url) values
  ((select id from public.users where email = 'james.jones@example.com'),     'passport',        'PA1234567', 'https://example.com/docs/passport-james.jpg'),
  ((select id from public.users where email = 'charlotte.taylor@example.com'),'driving_license', 'NSW998877', 'https://example.com/docs/licence-charlotte.jpg'),
  ((select id from public.users where email = 'amelia.white@example.com'),    'national_id',     'ID5566778', null),
  ((select id from public.users where email = 'henry.harris@example.com'),    'passport',        'PA7654321', 'https://example.com/docs/passport-henry.jpg'),
  ((select id from public.users where email = 'olivia.smith@example.com'),    'driving_license', 'NSW112233', 'https://example.com/docs/licence-olivia.jpg'),
  ((select id from public.users where email = 'sophie.clark@example.com'),    'national_id',     'ID0001112', null);

update public.verification_requests set status = 'approved' where document_number = 'NSW112233';
update public.verification_requests
set status = 'rejected', rejection_reason = 'The photo is blurry. Please upload a clearer picture.'
where document_number = 'ID0001112';

-- ---------------------------------------------------------------------
-- GPS history: 6 points per car around Sydney.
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

-- ---------------------------------------------------------------------
-- Complaints about cars
-- ---------------------------------------------------------------------
insert into public.complaints (car_id, user_id, title, description, priority, status, resolution_note, created_at) values
  ((select id from public.cars where plate_number = 'FLX-102'), (select id from public.users where email = 'olivia.smith@example.com'),
   'Air conditioning not working', 'The AC only blew warm air for the whole rental.', 'medium', 'open', null, now() - interval '2 days'),
  ((select id from public.cars where plate_number = 'FLX-105'), (select id from public.users where email = 'grace.walker@example.com'),
   'Strong smell inside the car', 'Smelled of smoke even though the car is non-smoking.', 'low', 'in_progress', null, now() - interval '6 days'),
  ((select id from public.cars where plate_number = 'FLX-106'), (select id from public.users where email = 'leo.hall@example.com'),
   'Warning light on dashboard', 'A brake warning light came on during the rental.', 'urgent', 'open', null, now() - interval '1 days'),
  ((select id from public.cars where plate_number = 'FLX-108'), (select id from public.users where email = 'max.young@example.com'),
   'Seat belt stuck', 'Rear left seat belt would not come out.', 'high', 'resolved', 'The workshop replaced the seat belt reel.', now() - interval '17 days');

-- Extra generated complaints over the last 30 days, so the dashboard
-- charts have something to show.
insert into public.complaints (car_id, user_id, title, description, priority, status, resolution_note, created_at)
select
  (select id from public.cars order by plate_number offset (n % 12) limit 1),
  (select id from public.users order by email offset (n % 45) limit 1),
  (array['Dirty interior', 'Car not ready at pickup', 'Phone charger broken', 'Low tyre pressure'])[1 + (n % 4)],
  'Sample complaint for testing the dashboard.',
  (array['low', 'medium', 'medium', 'high', 'urgent'])[1 + (n % 5)],
  (array['open', 'in_progress', 'resolved', 'closed', 'resolved'])[1 + (n % 5)],
  -- Resolved complaints need a note saying what was done.
  case when n % 5 in (2, 4) then 'Sorted out with the customer (sample data).' end,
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
   'Electric cars only?', 'Can I book an electric car for my whole trip?', 'open');

insert into public.car_queries (car_id, user_id, subject, message, status, answer) values
  ((select id from public.cars where plate_number = 'FLX-105'), (select id from public.users where email = 'olivia.smith@example.com'),
   'Is there a phone charger?', 'Does the Model 3 have USB-C charging for passengers?', 'answered',
   'Yes, there are two USB-C ports in the back.');

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------
insert into public.notifications (title, body, audience, status) values
  ('Holiday opening hours', 'Our branches close at 2pm on 24 December and stay closed on 25 December.', 'all_users', 'sent'),
  ('Weekend maintenance', 'The admin panel will be read-only on Sunday from 2am to 4am.', 'admins', 'draft');

insert into public.notifications (title, body, audience, user_id, status) values
  ('Your ID was approved', 'Thanks Olivia, your identity is now verified.', 'single_user',
   (select id from public.users where email = 'olivia.smith@example.com'), 'sent');


-- ---------------------------------------------------------------------
-- Branches (pickup and return places)
-- ---------------------------------------------------------------------
insert into public.branches (name, address, city, phone, opening_hours, is_active) values
  ('Sydney CBD',       '120 George St',           'Sydney',    '+61 2 9000 1001', 'Mon-Fri 7am-7pm, Sat-Sun 8am-5pm', true),
  ('Sydney Airport',   'Domestic Terminal 2',     'Sydney',    '+61 2 9000 1002', 'Every day 5am-11pm',              true),
  ('Melbourne CBD',    '45 Collins St',           'Melbourne', '+61 3 9000 1003', 'Mon-Fri 7am-7pm, Sat 8am-4pm',    true),
  ('Brisbane Airport', 'Domestic Terminal',       'Brisbane',  '+61 7 9000 1004', 'Every day 6am-10pm',              true),
  ('Parramatta',       '8 Church St',             'Sydney',    '+61 2 9000 1005', 'Closed for renovation',           false);

-- ---------------------------------------------------------------------
-- Rental details for every car: category, gearbox, fuel, price per
-- day, odometer and home branch.
-- ---------------------------------------------------------------------
update public.cars as car
set
  category = details.category,
  transmission = details.transmission,
  fuel_type = details.fuel_type,
  daily_rate = details.daily_rate,
  odometer_km = details.odometer_km,
  branch_id = (select branch.id from public.branches as branch where branch.name = details.branch_name),
  registration_expiry = current_date + details.registration_days,
  insurance_expiry = current_date + details.insurance_days
from (values
  ('FLX-101', 'midsize', 'automatic', 'hybrid',   89.00, 18400, 'Sydney CBD',        210, 150),
  ('FLX-102', 'compact', 'automatic', 'petrol',   69.00, 32100, 'Sydney Airport',    95,  300),
  ('FLX-103', 'suv',     'automatic', 'electric', 119.00, 9800, 'Sydney CBD',        320, 40),
  ('FLX-104', 'suv',     'automatic', 'electric', 115.00, 12500, 'Melbourne CBD',    18,  200),
  ('FLX-105', 'luxury',  'automatic', 'electric', 139.00, 21000, 'Sydney Airport',   150, 260),
  ('FLX-106', 'luxury',  'automatic', 'electric', 149.00, 15200, 'Sydney CBD',       240, 12),
  ('FLX-107', 'midsize', 'automatic', 'petrol',   79.00, 45800, 'Brisbane Airport',  60,  90),
  ('FLX-108', 'suv',     'automatic', 'petrol',   99.00, 38900, 'Melbourne CBD',     280, 330),
  ('FLX-109', 'van',     'manual',    'diesel',   159.00, 61200, 'Sydney Airport',   130, 170),
  ('FLX-110', 'compact', 'automatic', 'electric', 89.00, 70300, 'Parramatta',        -20, -5),
  ('FLX-111', 'economy', 'automatic', 'electric', 59.00, 28700, 'Brisbane Airport',  190, 220),
  ('FLX-112', 'compact', 'automatic', 'electric', 85.00, 6400,  'Melbourne CBD',     350, 365)
) as details (plate_number, category, transmission, fuel_type, daily_rate, odometer_km, branch_name, registration_days, insurance_days)
where car.plate_number = details.plate_number;


-- ---------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------

-- Finished rentals over the last 4 weeks, so the dashboard and the
-- payments list have history. Each car has at most one rental a week,
-- so they never overlap. Inactive cars have no history.
insert into public.bookings (
  user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status,
  odometer_out, odometer_in, picked_up_at, returned_at, created_at
)
select
  (select app_user.id from public.users as app_user order by app_user.email offset ((car_number * 4 + week) % 45) limit 1),
  car.id,
  car.branch_id,
  car.branch_id,
  date_trunc('day', now()) - ((28 - week * 7) * interval '1 day') + interval '9 hours',
  date_trunc('day', now()) - ((28 - week * 7) * interval '1 day') + interval '9 hours'
    + ((2 + (car_number + week) % 4) * interval '1 day'),
  'completed',
  car.odometer_km - 1500 + week * 300,
  car.odometer_km - 1500 + week * 300 + 120 + (car_number * 37) % 400,
  date_trunc('day', now()) - ((28 - week * 7) * interval '1 day') + interval '9 hours',
  date_trunc('day', now()) - ((28 - week * 7) * interval '1 day') + interval '9 hours'
    + ((2 + (car_number + week) % 4) * interval '1 day'),
  date_trunc('day', now()) - ((32 - week * 7) * interval '1 day')
from (
  select cars.*, row_number() over (order by cars.plate_number) as car_number
  from public.cars as cars
  where cars.status <> 'inactive'
) as car
cross join generate_series(0, 3) as week
where (car.car_number + week) % 3 <> 0;

-- Cars that are out right now ("in use") have an active rental.
-- Two of them come back today.
insert into public.bookings (
  user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status,
  odometer_out, picked_up_at, deposit_amount, notes
) values
  ((select id from public.users where email = 'olivia.smith@example.com'), (select id from public.cars where plate_number = 'FLX-102'),
   (select id from public.branches where name = 'Sydney Airport'), (select id from public.branches where name = 'Sydney Airport'),
   now() - interval '2 days', date_trunc('day', now()) + interval '17 hours', 'active', 32100, now() - interval '2 days', 300, null),
  ((select id from public.users where email = 'grace.walker@example.com'), (select id from public.cars where plate_number = 'FLX-103'),
   (select id from public.branches where name = 'Sydney CBD'), (select id from public.branches where name = 'Sydney Airport'),
   now() - interval '1 day', now() + interval '3 days', 'active', 9800, now() - interval '1 day', 500, 'One-way: returns at the airport.'),
  ((select id from public.users where email = 'leo.hall@example.com'), (select id from public.cars where plate_number = 'FLX-105'),
   (select id from public.branches where name = 'Sydney Airport'), (select id from public.branches where name = 'Sydney Airport'),
   now() - interval '4 days', date_trunc('day', now()) + interval '11 hours', 'active', 21000, now() - interval '4 days', 500, null),
  ((select id from public.users where email = 'max.young@example.com'), (select id from public.cars where plate_number = 'FLX-108'),
   (select id from public.branches where name = 'Melbourne CBD'), (select id from public.branches where name = 'Melbourne CBD'),
   now() - interval '3 days', now() + interval '4 days', 'active', 38900, now() - interval '3 days', 300, 'Child seat requested.'),
  ((select id from public.users where email = 'henry.harris@example.com'), (select id from public.cars where plate_number = 'FLX-112'),
   (select id from public.branches where name = 'Melbourne CBD'), (select id from public.branches where name = 'Melbourne CBD'),
   now() - interval '6 hours', now() + interval '2 days', 'active', 6400, now() - interval '6 hours', 300, null);

-- Coming up: two pickups later today, then the next few days.
insert into public.bookings (
  user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status, deposit_amount, discount_amount, notes
) values
  ((select id from public.users where email = 'archie.wright@example.com'), (select id from public.cars where plate_number = 'FLX-109'),
   (select id from public.branches where name = 'Sydney Airport'), (select id from public.branches where name = 'Sydney Airport'),
   date_trunc('day', now()) + interval '15 hours', date_trunc('day', now()) + interval '3 days 15 hours', 'confirmed', 500, 0,
   'Group of 10 to the Blue Mountains.'),
  ((select id from public.users where email = 'lily.scott@example.com'), (select id from public.cars where plate_number = 'FLX-101'),
   (select id from public.branches where name = 'Sydney CBD'), (select id from public.branches where name = 'Sydney CBD'),
   date_trunc('day', now()) + interval '16 hours 30 minutes', date_trunc('day', now()) + interval '2 days 16 hours', 'confirmed', 300, 20,
   'Returning customer: $20 off.'),
  ((select id from public.users where email = 'charlotte.taylor@example.com'), (select id from public.cars where plate_number = 'FLX-104'),
   (select id from public.branches where name = 'Melbourne CBD'), (select id from public.branches where name = 'Melbourne CBD'),
   date_trunc('day', now()) + interval '2 days 10 hours', date_trunc('day', now()) + interval '9 days 10 hours', 'confirmed', 500, 0, null),
  ((select id from public.users where email = 'james.jones@example.com'), (select id from public.cars where plate_number = 'FLX-111'),
   (select id from public.branches where name = 'Brisbane Airport'), (select id from public.branches where name = 'Brisbane Airport'),
   date_trunc('day', now()) + interval '3 days 8 hours', date_trunc('day', now()) + interval '5 days 8 hours', 'pending', 0, 0,
   'Waiting for the licence check.'),
  ((select id from public.users where email = 'amelia.white@example.com'), (select id from public.cars where plate_number = 'FLX-107'),
   (select id from public.branches where name = 'Brisbane Airport'), (select id from public.branches where name = 'Brisbane Airport'),
   date_trunc('day', now()) + interval '5 days 9 hours', date_trunc('day', now()) + interval '6 days 9 hours', 'pending', 0, 0, null);

-- A cancelled booking and a no-show.
insert into public.bookings (
  user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status, cancel_reason, cancelled_at
) values
  ((select id from public.users where email = 'ruby.allen@example.com'), (select id from public.cars where plate_number = 'FLX-104'),
   (select id from public.branches where name = 'Melbourne CBD'), (select id from public.branches where name = 'Melbourne CBD'),
   date_trunc('day', now()) + interval '12 days 9 hours', date_trunc('day', now()) + interval '14 days 9 hours', 'cancelled',
   'Customer changed travel dates.', now() - interval '1 day');

insert into public.bookings (
  user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at, status
) values
  ((select id from public.users where email = 'ella.king@example.com'), (select id from public.cars where plate_number = 'FLX-111'),
   (select id from public.branches where name = 'Brisbane Airport'), (select id from public.branches where name = 'Brisbane Airport'),
   date_trunc('day', now()) - interval '2 days' + interval '10 hours', date_trunc('day', now()) - interval '1 day' + interval '10 hours', 'no_show');

-- ---------------------------------------------------------------------
-- Payments: every finished or running rental was paid by card when the
-- car was picked up. Deposits were taken and given back on return.
-- ---------------------------------------------------------------------
insert into public.payments (booking_id, kind, method, amount, status, reference, paid_at, created_at)
select
  booking.id, 'rental',
  case when booking.rental_days % 4 = 0 then 'cash' else 'card' end,
  booking.total_amount, 'paid',
  case when booking.rental_days % 4 = 0 then null else 'TXN-' || upper(substr(md5(booking.id::text), 1, 8)) end,
  booking.picked_up_at, booking.picked_up_at
from public.bookings as booking
where booking.status in ('completed', 'active');

insert into public.payments (booking_id, kind, method, amount, status, paid_at, created_at)
select booking.id, 'deposit', 'card', booking.deposit_amount, 'paid', booking.picked_up_at, booking.picked_up_at
from public.bookings as booking
where booking.status = 'active' and booking.deposit_amount > 0;

-- A fuel charge on a few finished rentals.
insert into public.payments (booking_id, kind, method, amount, status, note, paid_at, created_at)
select booking.id, 'extra_charge', 'card', 45.00, 'paid', 'Returned with a quarter tank of fuel.', booking.returned_at, booking.returned_at
from public.bookings as booking
where booking.status = 'completed' and booking.odometer_in % 5 = 0;

-- A deposit for an upcoming booking, still waiting to go through.
insert into public.payments (booking_id, kind, method, amount, status, reference)
select booking.id, 'deposit', 'card', booking.deposit_amount, 'pending', 'Pre-authorisation'
from public.bookings as booking
join public.cars as car on car.id = booking.car_id
where booking.status = 'confirmed' and car.plate_number = 'FLX-109';



-- ---------------------------------------------------------------------
-- Maintenance
-- ---------------------------------------------------------------------
insert into public.maintenance_records (car_id, kind, description, status, scheduled_for, cost, odometer_km) values
  ((select id from public.cars where plate_number = 'FLX-106'), 'repair', 'Brake warning light: check brake pads and sensor.', 'in_progress', current_date - 1, null, 15200),
  ((select id from public.cars where plate_number = 'FLX-101'), 'service', '20,000 km service.', 'scheduled', current_date + 6, null, null),
  ((select id from public.cars where plate_number = 'FLX-109'), 'tyres', 'Replace two front tyres.', 'scheduled', current_date + 4, null, null),
  ((select id from public.cars where plate_number = 'FLX-104'), 'inspection', 'Yearly registration inspection.', 'scheduled', current_date + 12, null, null),
  ((select id from public.cars where plate_number = 'FLX-107'), 'service', '45,000 km service.', 'completed', current_date - 20, 389.00, 44100),
  ((select id from public.cars where plate_number = 'FLX-102'), 'cleaning', 'Deep clean after smoke smell complaint.', 'completed', current_date - 9, 120.00, null),
  ((select id from public.cars where plate_number = 'FLX-108'), 'repair', 'Fix rear left seat belt.', 'completed', current_date - 16, 210.00, 37800);

-- ---------------------------------------------------------------------
-- Customer app installs (normally sent by the app itself through
-- public.register_my_device). Most people are on 1.4.0; a few are
-- still on the old 1.2.3 and 1.3.x versions.
-- ---------------------------------------------------------------------
insert into public.user_devices (user_id, device_key, platform, app_version, last_seen_at)
select
  person.id,
  'seed-device-' || person.row_number,
  case when person.row_number % 3 = 0 then 'ios' else 'android' end,
  case
    when person.row_number % 7 = 0 then '1.2.3'
    when person.row_number % 5 = 0 then '1.3.0'
    when person.row_number % 4 = 0 then '1.3.1'
    else '1.4.0'
  end,
  now() - (person.row_number || ' hours')::interval
from (
  select users.id, row_number() over (order by users.email) as row_number
  from public.users
) as person;

-- Olivia also has an old tablet that was never updated.
insert into public.user_devices (user_id, device_key, platform, app_version, last_seen_at)
select users.id, 'seed-device-olivia-tablet', 'ios', '1.2.3', now() - interval '6 days'
from public.users
where users.email = 'olivia.smith@example.com';

-- ---------------------------------------------------------------------
-- Insurance, registration state and next service for most cars.
-- FLX-104's registration and FLX-106's insurance run out soon, and
-- FLX-108 is close to its service, so the bell has reminders to show.
-- ---------------------------------------------------------------------
update public.cars as car
set
  insurance_provider = details.provider,
  insurance_policy_number = details.policy_number,
  insurance_cover = details.cover,
  insurance_excess = details.excess,
  registration_state = details.state,
  next_service_due_date = current_date + details.service_days,
  next_service_due_km = car.odometer_km + details.service_km
from (values
  ('FLX-101', 'NRMA Insurance', 'FLT-20931', 'comprehensive',          1000.00, 'NSW', 120, 6000),
  ('FLX-102', 'NRMA Insurance', 'FLT-20932', 'comprehensive',          1000.00, 'NSW', 60,  4000),
  ('FLX-103', 'Allianz',        'AZ-778120', 'comprehensive',          1500.00, 'NSW', 200, 9000),
  ('FLX-104', 'RACV',           'RV-55102',  'comprehensive',          1200.00, 'VIC', 90,  5000),
  ('FLX-105', 'Allianz',        'AZ-778121', 'comprehensive',          2000.00, 'NSW', 150, 8000),
  ('FLX-107', 'QBE',            'QB-31007',  'third_party_fire_theft', 800.00,  'QLD', 75,  3000),
  ('FLX-108', 'QBE',            'QB-31008',  'comprehensive',          1000.00, 'VIC', 40,  600),
  ('FLX-109', 'NRMA Insurance', 'FLT-20939', 'third_party_property',   500.00,  'NSW', 30,  2500)
) as details(plate, provider, policy_number, cover, excess, state, service_days, service_km)
where car.plate_number = details.plate;

-- ---------------------------------------------------------------------
-- Driver licences and dates of birth, so cars can be handed over.
-- James Jones's licence runs out in 20 days and Lily Scott has no
-- licence recorded, so the warnings and reminders have something to
-- show.
-- ---------------------------------------------------------------------
update public.users as customer
set
  licence_number = upper(substr(md5(customer.email), 1, 9)),
  licence_state = case customer.city
    when 'Melbourne' then 'VIC'
    when 'Brisbane' then 'QLD'
    when 'Perth' then 'WA'
    when 'Adelaide' then 'SA'
    else 'NSW' end,
  licence_expiry = current_date + 400 + (abs(hashtext(customer.email)) % 1500),
  date_of_birth = date '1970-01-01' + (abs(hashtext(customer.email || 'dob')) % 12000)
where customer.email not in ('lily.scott@example.com');

update public.users set licence_expiry = current_date + 20
where email = 'james.jones@example.com';

-- ---------------------------------------------------------------------
-- Pricing rules: a summer season, Friday/Saturday pickups, and weekly
-- and monthly discounts. A past Easter season is turned off.
-- ---------------------------------------------------------------------
insert into public.pricing_rules (name, kind, percent_change, starts_on, ends_on, min_days, category, is_active) values
  ('Summer holidays', 'season',      15,  current_date - 10, current_date + 40, null, null,     true),
  ('Weekend pickup',  'weekend',     10,  null,              null,              null, null,     true),
  ('Weekly',          'long_rental', -10, null,              null,              7,    null,     true),
  ('Monthly',         'long_rental', -25, null,              null,              28,   null,     true),
  ('Luxury peak',     'season',      20,  current_date - 10, current_date + 40, null, 'luxury', true),
  ('Easter',          'season',      12,  current_date - 270, current_date - 260, null, null,   false);

-- ---------------------------------------------------------------------
-- Traffic fines: one during Olivia's rental (BK-000031), one for a car
-- when nobody had it, and one already paid by the business.
-- ---------------------------------------------------------------------
insert into public.traffic_fines (car_id, offence_at, offence_type, issuer, notice_number, amount, due_date, status)
select booking.car_id, coalesce(booking.picked_up_at, booking.pickup_at) + interval '5 hours', 'speeding',
  'Transport for NSW', 'TN-4471029', 274.00, current_date + 21, 'received'
from public.bookings as booking
join public.users as customer on customer.id = booking.user_id
where customer.email = 'olivia.smith@example.com' and booking.status = 'active'
limit 1;

insert into public.traffic_fines (car_id, offence_at, offence_type, issuer, notice_number, amount, due_date, status)
select car.id, now() - interval '200 days', 'parking', 'City of Sydney', 'CS-88120', 129.00, current_date + 7, 'received'
from public.cars as car where car.plate_number = 'FLX-106';

insert into public.traffic_fines (car_id, offence_at, offence_type, issuer, notice_number, amount, due_date, status, notes)
select car.id, now() - interval '40 days', 'toll', 'Linkt', 'LK-55001', 8.95, current_date - 20, 'paid_by_business',
  'Staff moved the car between branches.'
from public.cars as car where car.plate_number = 'FLX-104';

-- ---------------------------------------------------------------------
-- Business details for receipts and tax invoices. The ABN is left
-- empty: add yours on the Pricing page before issuing tax invoices.
-- ---------------------------------------------------------------------
update public.rental_settings
set business_address = 'Level 4, 100 Example Street, Sydney NSW 2000',
  business_email = 'accounts@flux.example',
  business_phone = '+61 2 9000 1000';

-- ---------------------------------------------------------------------
-- Branch operations: opening hours (matching each branch's text),
-- parking, key drop boxes at the airports, and one-way fees.
-- ---------------------------------------------------------------------
update public.branches set email = 'sydney.cbd@flux.example', parking_spaces = 40, one_way_fee = 30 where name = 'Sydney CBD';
update public.branches set email = 'sydney.airport@flux.example', parking_spaces = 120, after_hours_return = true, one_way_fee = 45 where name = 'Sydney Airport';
update public.branches set email = 'melbourne.cbd@flux.example', parking_spaces = 35, one_way_fee = 60 where name = 'Melbourne CBD';
update public.branches set email = 'brisbane.airport@flux.example', parking_spaces = 80, after_hours_return = true, one_way_fee = 60 where name = 'Brisbane Airport';

insert into public.branch_hours (branch_id, weekday, opens_at, closes_at)
select branch.id, day.weekday,
  case
    when branch.name = 'Sydney CBD' and day.weekday <= 5 then '07:00'::time
    when branch.name = 'Sydney CBD' then '08:00'::time
    when branch.name = 'Sydney Airport' then '05:00'::time
    when branch.name = 'Melbourne CBD' and day.weekday <= 5 then '07:00'::time
    when branch.name = 'Melbourne CBD' and day.weekday = 6 then '08:00'::time
    when branch.name = 'Brisbane Airport' then '06:00'::time
  end,
  case
    when branch.name = 'Sydney CBD' and day.weekday <= 5 then '19:00'::time
    when branch.name = 'Sydney CBD' then '17:00'::time
    when branch.name = 'Sydney Airport' then '23:00'::time
    when branch.name = 'Melbourne CBD' and day.weekday <= 5 then '19:00'::time
    when branch.name = 'Melbourne CBD' and day.weekday = 6 then '16:00'::time
    when branch.name = 'Brisbane Airport' then '22:00'::time
  end
from public.branches as branch
cross join generate_series(1, 7) as day(weekday)
where branch.is_active;

-- A car being moved to the airport, where the body shop is.
insert into public.car_transfers (car_id, to_branch_id, planned_for, notes)
select car.id, (select id from public.branches where name = 'Sydney Airport'), current_date + 2,
  'Going to the body shop next to the airport for the bumper repair.'
from public.cars as car
where car.plate_number = 'FLX-106';

-- ---------------------------------------------------------------------
-- Staff at the branches: a mix of jobs and employment types. One
-- contract ends soon and one driver's licence expires soon, so the
-- reminders have something to show.
-- ---------------------------------------------------------------------
insert into public.staff (full_name, email, phone, branch_id, job, duties, employment_type, employer,
  status, start_date, end_date, licence_number, licence_expiry, emergency_contact_name, emergency_contact_phone)
select s.full_name, s.email, s.phone, (select id from public.branches where name = s.branch), s.job, s.duties,
  s.employment_type, s.employer, s.status, current_date - s.started_days_ago,
  case when s.ends_in_days is null then null else current_date + s.ends_in_days end,
  s.licence_number,
  case when s.licence_in_days is null then null else current_date + s.licence_in_days end,
  s.emergency_name, s.emergency_phone
from (values
  ('Grace Lee',      'grace.lee@flux.example',      '+61 400 100 001', 'Sydney CBD',       'branch_manager',    'Runs the branch: rosters, cash-up, customer escalations', 'permanent_full_time', null, 'active',   1400, null::int, null, null::int, 'Daniel Lee', '+61 400 900 001'),
  ('Tom Nguyen',     'tom.nguyen@flux.example',     '+61 400 100 002', 'Sydney CBD',       'counter_agent',     'Pickups and returns at the desk, rental agreements',     'permanent_part_time', null, 'active',    300, null, null, null, null, null),
  ('Ava Patel',      'ava.patel@flux.example',      '+61 400 100 003', 'Sydney Airport',   'counter_agent',     'Airport desk, early shift',                              'permanent_full_time', null, 'active',    820, null, null, null, 'Raj Patel', '+61 400 900 003'),
  ('Jack Wilson',    'jack.wilson@flux.example',    '+61 400 100 004', 'Sydney Airport',   'driver',            'Moves cars between the airport, CBD and the body shop',  'contract', 'FleetMove Logistics', 'active', 160, 20, 'NSW7788123', 400, null, null),
  ('Mia Brown',      'mia.brown@flux.example',      '+61 400 100 005', 'Sydney Airport',   'cleaner',           'Cleans and refuels cars between rentals',                'casual', null, 'active',                 90, null, null, null, null, null),
  ('Noah Kim',       'noah.kim@flux.example',       '+61 400 100 006', 'Melbourne CBD',    'valet',             'Brings cars to the door and parks returns',              'permanent_full_time', null, 'active',    500, null, 'VIC5566001', 12, null, null),
  ('Ella Garcia',    'ella.garcia@flux.example',    '+61 400 100 007', 'Melbourne CBD',    'fleet_coordinator', 'Plans transfers and service bookings for Victoria',     'permanent_full_time', null, 'on_leave',  950, null, null, null, 'Luis Garcia', '+61 400 900 007'),
  ('Liam Thompson',  'liam.thompson@flux.example',  '+61 400 100 008', 'Brisbane Airport', 'mechanic',          'Light repairs, tyres and pre-rental safety checks',      'contract', 'QuickFix Auto', 'active',   200, 120, null, null, null, null),
  ('Zoe Martin',     'zoe.martin@flux.example',     '+61 400 100 009', 'Brisbane Airport', 'security',          'Night patrol of the car park',                           'casual', 'SecureCo', 'active',          60, null, null, null, null, null),
  ('Oscar White',    null,                          '+61 400 100 010', null,               'mechanic',          'Mobile mechanic for roadside call-outs',                 'contract', 'RoadReady Mobile', 'active', 30, 335, null, null, null, null),
  ('Ruby Harris',    'ruby.harris@flux.example',    '+61 400 100 011', 'Sydney CBD',       'cleaner',           'Weekend detailing',                                     'casual', null, 'left',                  400, -10, null, null, null, null)
) as s(full_name, email, phone, branch, job, duties, employment_type, employer, status,
  started_days_ago, ends_in_days, licence_number, licence_in_days, emergency_name, emergency_phone);
