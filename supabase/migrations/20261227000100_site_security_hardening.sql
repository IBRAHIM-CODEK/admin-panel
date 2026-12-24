-- =====================================================================
-- Tighter rules for the customer website
--
-- The site_* functions (migration 20261226000100_customer_website) are
-- how customers use the database. A security review found a few gaps.
-- None of them changes how the website is used normally, so the
-- website itself doesn't change:
--
--   1. Quotes and bookings must use the car's own branch for pickup.
--      Before, any open branch was accepted, so a caller could pick a
--      branch with cheaper pricing rules for a car that isn't there.
--   2. Changing your name after your licence was checked means it has
--      to be checked again (the licence has the name on it), the same
--      as changing the licence details.
--   3. A customer can put at most 5 files in a request's folder in
--      Storage, and the size and type of a file are read from Storage
--      instead of trusting what the website says.
--   4. Two requests sent at the same moment can't get past the "one
--      waiting verification request" and "at most 3 upcoming bookings"
--      rules.
--   5. A wrong phone number or date of birth gets a friendly message
--      instead of a database error.
--
-- Every function here is changed with "create or replace", which keeps
-- its existing grants (who may call it), so no grant lines are needed.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Pickup only from the car's own branch
-- ---------------------------------------------------------------------

-- The price before booking, with everything that would stop the booking
-- (car taken, branch closed at that time). Same as before, plus: the
-- pickup branch must be the branch the car is at.
create or replace function public.site_quote(
  target_car_id uuid,
  pickup_branch uuid,
  return_branch uuid,
  pickup timestamptz,
  return_by timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer;
  priced record;
  fee numeric := 0;
  rate numeric;
  rental_total numeric;
  problems text[] := '{}';
  problem text;
begin
  if not private.car_is_on_website(target_car_id) then
    raise exception 'This car can''t be booked right now.' using errcode = 'P0001';
  end if;
  -- New: the car is picked up where it is. Pricing rules can be set per
  -- branch, so another branch could give a different price.
  if site_quote.pickup_branch is distinct from (
    select car.branch_id from public.cars as car where car.id = target_car_id
  ) then
    raise exception 'This car can only be picked up from its own branch. Pick that branch for pickup.'
      using errcode = 'P0001';
  end if;
  if not private.branch_is_open_for_bookings(pickup_branch)
    or not private.branch_is_open_for_bookings(return_branch) then
    raise exception 'Pick an open branch for pickup and return.' using errcode = 'P0001';
  end if;
  if pickup is null or return_by is null or return_by <= pickup then
    raise exception 'The return must be after the pickup.' using errcode = 'P0001';
  end if;

  days := greatest(1, ceil(extract(epoch from (return_by - pickup)) / 86400))::int;
  select * into priced from private.apply_pricing_rules(target_car_id, pickup_branch, pickup, days);

  if return_branch <> pickup_branch then
    select branch.one_way_fee into fee from public.branches as branch where branch.id = return_branch;
  end if;

  select settings.gst_rate into rate from public.rental_settings as settings;
  rental_total := priced.daily_rate * days;

  if pickup < now() + interval '2 hours' then
    problems := problems || 'Pick a pickup time at least 2 hours from now.'::text;
  end if;
  if pickup > now() + interval '180 days' then
    problems := problems || 'Bookings open up to 180 days ahead.'::text;
  end if;
  if days > 60 then
    problems := problems || 'Book at most 60 days at a time. For longer rentals, contact the branch.'::text;
  end if;
  if private.car_is_taken(target_car_id, pickup, return_by) then
    problems := problems || 'This car is already booked for some of that time.'::text;
  end if;
  problem := private.branch_hours_problem(pickup_branch, pickup, false);
  if problem is not null then
    problems := problems || ('Pickup: ' || problem);
  end if;
  problem := private.branch_hours_problem(return_branch, return_by, true);
  if problem is not null then
    problems := problems || ('Return: ' || problem);
  end if;

  return jsonb_build_object(
    'rental_days', days,
    'daily_rate', priced.daily_rate,
    'base_daily_rate', priced.base_rate,
    'pricing_note', priced.note,
    'rental_total', rental_total,
    'one_way_fee', coalesce(fee, 0),
    'total', rental_total + coalesce(fee, 0),
    -- Prices include GST (gst_rate is a percentage, e.g. 10): the GST part of the total.
    'gst_included', round((rental_total + coalesce(fee, 0)) * rate / (100 + rate), 2),
    'problems', to_jsonb(problems),
    'can_book', cardinality(problems) = 0
  );
end;
$$;

-- Books a car. The booking starts as 'pending': an admin confirms it.
-- Same as before, plus a lock so two bookings sent at the same moment
-- by one customer are handled one after the other (see "New" below).
-- The pickup branch rule comes from site_quote(), which this calls.
create or replace function public.site_book_car(
  target_car_id uuid,
  pickup_branch uuid,
  return_branch uuid,
  pickup timestamptz,
  return_by timestamptz,
  signed_name text,
  agreement_version text,
  notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  settings public.rental_settings;
  quote jsonb;
  driver_age integer;
  clean_signature text := btrim(coalesce(site_book_car.signed_name, ''));
  clean_notes text := nullif(btrim(coalesce(site_book_car.notes, '')), '');
  car_name text;
  new_booking public.bookings;
begin
  -- New: only one booking at a time per customer. Without this, two
  -- requests sent together could both count 2 upcoming bookings and
  -- both go through, ending with 4. The lock is released by itself
  -- when this call finishes. The text before the id keeps this lock
  -- apart from any other lock that uses a customer id.
  perform pg_advisory_xact_lock(hashtextextended('site_book_car:' || customer.id::text, 0));

  select * into settings from public.rental_settings;

  if customer.verification_status <> 'verified' then
    raise exception 'Your licence has to be checked before you can book. Send it from your account page.'
      using errcode = 'P0001', hint = 'not_verified';
  end if;
  if customer.licence_number is null or customer.licence_expiry is null or customer.date_of_birth is null then
    raise exception 'Add your licence details and date of birth on your account page first.'
      using errcode = 'P0001', hint = 'missing_licence';
  end if;

  -- Checks the car, branches (pickup at the car's own branch) and
  -- dates, and works out the price.
  quote := public.site_quote(target_car_id, pickup_branch, return_branch, pickup, return_by);
  if not (quote ->> 'can_book')::boolean then
    raise exception '%', quote -> 'problems' ->> 0 using errcode = 'P0001';
  end if;

  driver_age := extract(year from age((pickup at time zone 'Australia/Sydney')::date, customer.date_of_birth))::int;
  if driver_age < settings.minimum_driver_age then
    raise exception 'Drivers must be at least % years old at pickup.', settings.minimum_driver_age
      using errcode = 'P0001';
  end if;
  if customer.licence_expiry < (return_by at time zone 'Australia/Sydney')::date then
    raise exception 'Your licence expires before the return date. Update it on your account page.'
      using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.bookings as booking
    where booking.user_id = customer.id and booking.status in ('pending', 'confirmed')
  ) >= 3 then
    raise exception 'You can have up to 3 upcoming bookings at a time.' using errcode = 'P0001';
  end if;

  if site_book_car.agreement_version is distinct from settings.agreement_version then
    raise exception 'The rental agreement was just updated. Read it again before you book.'
      using errcode = 'P0001', hint = 'agreement_changed';
  end if;
  if lower(clean_signature) <> lower(btrim(customer.full_name)) then
    raise exception 'Type your full name exactly as it is on your account (%) to sign.', customer.full_name
      using errcode = 'P0001';
  end if;
  if clean_notes is not null and char_length(clean_notes) > 500 then
    raise exception 'Keep the note under 500 characters.' using errcode = 'P0001';
  end if;

  begin
    insert into public.bookings (
      user_id, car_id, pickup_branch_id, return_branch_id, pickup_at, return_at,
      status, source, notes, agreement_version, agreement_signed_name, agreement_signed_at
    )
    values (
      customer.id, target_car_id, pickup_branch, return_branch, pickup, return_by,
      'pending', 'website', clean_notes, settings.agreement_version, clean_signature, now()
    )
    returning * into new_booking;
  exception
    when exclusion_violation then
      raise exception 'Sorry, someone just booked this car for some of that time. Pick other times or another car.'
        using errcode = 'P0001';
  end;

  select car.make || ' ' || car.model into car_name from public.cars as car where car.id = target_car_id;

  perform private.log_customer_activity(customer.id, 'booking_requested',
    'Asked to book ' || car_name || ', ' || private.sydney_text(pickup) || ' to '
      || private.sydney_text(return_by) || ' (' || new_booking.booking_number || ')',
    new_booking.id);
  perform private.notify_admins_with('bookings.write', 'website_booking',
    'Booking request ' || new_booking.booking_number || ': ' || car_name,
    customer.full_name || ' asked on the website to book ' || car_name || ' from '
      || private.sydney_text(pickup) || ' to ' || private.sydney_text(return_by)
      || ' (Sydney time). Confirm or cancel it.',
    about_booking => new_booking.id);

  return jsonb_build_object('id', new_booking.id, 'booking_number', new_booking.booking_number);
end;
$$;

-- ---------------------------------------------------------------------
-- 2 and 5. Profile changes
-- ---------------------------------------------------------------------

-- Changes the customer's own details. Changing the name, licence or
-- date of birth after the licence was checked means it has to be
-- checked again. Same as before, plus:
--   * a name change now counts too: the name is on the licence, and the
--     booking is signed with it, so a checked customer could otherwise
--     book under a name nobody checked,
--   * the phone number and date of birth get friendly messages.
create or replace function public.site_update_my_profile(
  full_name text,
  phone text default null,
  city text default null,
  date_of_birth date default null,
  licence_number text default null,
  licence_state text default null,
  licence_expiry date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  clean_name text := btrim(coalesce(site_update_my_profile.full_name, ''));
  clean_phone text := nullif(btrim(coalesce(site_update_my_profile.phone, '')), '');
  clean_licence text := nullif(upper(btrim(coalesce(site_update_my_profile.licence_number, ''))), '');
  name_changed boolean;
  licence_changed boolean;
  next_status text;
begin
  if char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'Enter your full name (2 to 120 characters).' using errcode = 'P0001';
  end if;
  -- New: the same rule as the users_phone_format check on the table,
  -- so the customer reads this instead of a database error.
  if clean_phone is not null and clean_phone !~ '^\+?[0-9 ()-]{6,20}$' then
    raise exception 'Enter a phone number using only digits, spaces, brackets or dashes (6 to 20 characters), like 0412 345 678 or +61 412 345 678.'
      using errcode = 'P0001';
  end if;
  if clean_licence is not null and clean_licence !~ '^[A-Z0-9 -]{4,20}$' then
    raise exception 'Enter the licence number as it is on the card (4 to 20 letters or digits).'
      using errcode = 'P0001';
  end if;
  if site_update_my_profile.licence_expiry is not null and site_update_my_profile.licence_expiry < current_date then
    raise exception 'This licence has expired. Add your current licence.' using errcode = 'P0001';
  end if;
  -- The same 16-year rule as before, with a clearer message.
  if site_update_my_profile.date_of_birth is not null
    and site_update_my_profile.date_of_birth > current_date - interval '16 years' then
    raise exception 'Check your date of birth: you must be at least 16 years old.' using errcode = 'P0001';
  end if;
  -- New: a date more than 120 years ago is a typing mistake.
  if site_update_my_profile.date_of_birth is not null
    and site_update_my_profile.date_of_birth < current_date - interval '120 years' then
    raise exception 'Check your date of birth: it is more than 120 years ago.' using errcode = 'P0001';
  end if;

  -- Changing only capital letters or spaces around the name doesn't
  -- count as a new name.
  name_changed := lower(clean_name) is distinct from lower(btrim(customer.full_name));
  licence_changed :=
    clean_licence is distinct from customer.licence_number
    or site_update_my_profile.licence_state is distinct from customer.licence_state
    or site_update_my_profile.licence_expiry is distinct from customer.licence_expiry
    or site_update_my_profile.date_of_birth is distinct from customer.date_of_birth;

  next_status := customer.verification_status;
  if (name_changed or licence_changed) and customer.verification_status = 'verified' then
    next_status := 'unverified';
  end if;

  update public.users
  set full_name = clean_name,
      phone = clean_phone,
      city = nullif(btrim(coalesce(site_update_my_profile.city, '')), ''),
      date_of_birth = site_update_my_profile.date_of_birth,
      licence_number = clean_licence,
      licence_state = site_update_my_profile.licence_state,
      licence_expiry = site_update_my_profile.licence_expiry,
      verification_status = next_status
  where users.id = customer.id;

  if next_status <> customer.verification_status then
    perform private.log_customer_activity(customer.id, 'profile_updated',
      case when licence_changed
        then 'Changed their licence details, so their licence has to be checked again'
        else 'Changed their name, so their licence has to be checked again'
      end);
  else
    perform private.log_customer_activity(customer.id, 'profile_updated', 'Updated their details');
  end if;

  return public.site_my_profile();
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Verification files
-- ---------------------------------------------------------------------

-- May the signed-in customer upload a file with this name? Only into
-- <their id>/<their pending request id>/..., only while their account
-- is active, and (new) only while that folder has fewer than 5 files.
-- Without the limit, a customer could fill Storage with files they
-- never add to the request. Files an admin archived don't count, the
-- same as in check_verification_document(). (security definer:
-- customers can't read verification_requests or other files themselves.)
create or replace function private.can_upload_verification_file(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  folders text[] := storage.foldername(object_name);
  customer_id uuid := private.my_active_customer_id();
begin
  if customer_id is null or cardinality(folders) <> 2 then
    return false;
  end if;
  return folders[1] = customer_id::text
    and exists (
      select 1 from public.verification_requests as request
      where request.id::text = folders[2]
        and request.user_id = customer_id
        and request.status = 'pending'
    )
    and (
      select count(*)
      from storage.objects as object
      where object.bucket_id = 'verification-documents'
        -- The folder is made of two uuids, which have no % or _ in
        -- them, so this "like" matches exactly that folder.
        and object.name like folders[1] || '/' || folders[2] || '/%'
        and not exists (
          select 1 from public.verification_documents as document
          where document.storage_path = object.name
            and document.deleted_at is not null
        )
    ) < 5;
end;
$$;

-- Lists a file the customer uploaded for their pending request. The
-- file must already be in Storage at <customer id>/<request id>/...
-- (the storage rule above lets them upload only there).
-- New: the size and type are read from Storage, which measured the file
-- itself, instead of trusting the content_type and size_bytes the
-- website sends. The two arguments stay so the website doesn't change,
-- but they are no longer used.
create or replace function public.site_add_verification_file(
  request uuid,
  storage_path text,
  file_name text,
  content_type text,
  size_bytes integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  uploaded record;
  real_type text;
  real_size bigint;
  new_id uuid;
begin
  if not exists (
    select 1 from public.verification_requests as pending
    where pending.id = site_add_verification_file.request
      and pending.user_id = customer.id
      and pending.status = 'pending'
  ) then
    raise exception 'Files can only be added to your request while it is waiting to be checked.'
      using errcode = 'P0001';
  end if;

  select object.metadata into uploaded
  from storage.objects as object
  where object.bucket_id = 'verification-documents'
    and object.name = site_add_verification_file.storage_path;
  if not found then
    raise exception 'We couldn''t find that file. Upload it again.' using errcode = 'P0001';
  end if;

  -- Storage keeps the type the file was uploaded with (only allowed
  -- types get in) and the size it measured. Drop anything after a ";"
  -- (like "; charset=...") so only the type itself is kept.
  real_type := nullif(lower(btrim(split_part(uploaded.metadata ->> 'mimetype', ';', 1))), '');
  real_size := (uploaded.metadata ->> 'size')::bigint;
  if real_type is null or real_size is null then
    raise exception 'That file hasn''t finished uploading. Try again in a moment.' using errcode = 'P0001';
  end if;
  if real_size < 1 or real_size > 10485760 then
    raise exception 'Each file must be between 1 byte and 10 MB.' using errcode = 'P0001';
  end if;

  -- check_verification_document() checks the folder, the type, the
  -- size, the number of files and that the file really was uploaded.
  insert into public.verification_documents (request_id, storage_path, file_name, content_type, size_bytes)
  values (site_add_verification_file.request, site_add_verification_file.storage_path,
          left(site_add_verification_file.file_name, 255), real_type, real_size::integer)
  returning verification_documents.id into new_id;

  perform private.log_customer_activity(customer.id, 'document_uploaded',
    'Uploaded ' || left(site_add_verification_file.file_name, 200));
  return new_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. One waiting verification request per customer
-- ---------------------------------------------------------------------

-- The database itself now refuses a second waiting ('pending') request
-- for the same customer, even if two are sent at the same moment.
-- (The seed data and the website already keep to this: it only adds
-- the guarantee.)
create unique index verification_requests_one_pending_per_customer
  on public.verification_requests (user_id)
  where status = 'pending';

-- A clear message when someone tries anyway (the admin panel's "Add
-- request" form, or the website). The index above is what really stops
-- two requests sent together; this only explains it in plain words.
-- Every new request starts as pending (start_verification_as_pending),
-- so every insert is checked.
create or replace function private.check_one_pending_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.verification_requests as request
    where request.user_id = new.user_id and request.status = 'pending'
  ) then
    raise exception 'This customer already has a verification request waiting to be checked. Approve or reject it first.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function private.check_one_pending_verification() from public;

create trigger verification_requests_one_pending
before insert on public.verification_requests
for each row execute function private.check_one_pending_verification();

-- Asks Flux to check the customer's licence (or passport / ID).
-- The files are uploaded next, with site_add_verification_file().
-- Same as before, plus a friendly message if two requests are sent at
-- the same moment and the index above refuses the second one.
create or replace function public.site_submit_verification(document_type text, document_number text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer public.users := private.require_website_customer(false);
  clean_number text := upper(btrim(coalesce(site_submit_verification.document_number, '')));
  new_id uuid;
begin
  if customer.verification_status = 'verified' then
    raise exception 'Your licence is already checked.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.verification_requests as request
    where request.user_id = customer.id and request.status = 'pending'
  ) then
    raise exception 'You already have a request waiting to be checked.' using errcode = 'P0001';
  end if;
  if site_submit_verification.document_type not in ('driving_license', 'passport', 'national_id') then
    raise exception 'Pick a document type.' using errcode = 'P0001';
  end if;
  if char_length(clean_number) < 3 or char_length(clean_number) > 40 then
    raise exception 'Enter the document number (3 to 40 characters).' using errcode = 'P0001';
  end if;

  begin
    insert into public.verification_requests (user_id, document_type, document_number, status)
    values (customer.id, site_submit_verification.document_type, clean_number, 'pending')
    returning verification_requests.id into new_id;
  exception
    when unique_violation then
      raise exception 'You already have a request waiting to be checked.' using errcode = 'P0001';
  end;

  perform private.log_customer_activity(customer.id, 'verification_submitted',
    'Sent a ' || replace(site_submit_verification.document_type, '_', ' ') || ' to be checked');
  perform private.notify_admins_with('verification.review', 'website_verification',
    'New verification request: ' || customer.full_name,
    customer.full_name || ' sent their ' || replace(site_submit_verification.document_type, '_', ' ')
      || ' to be checked on the website.',
    about_user => customer.id);

  return new_id;
end;
$$;
