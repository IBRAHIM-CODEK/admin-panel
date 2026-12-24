-- =====================================================================
-- Finer payments, receipts, GST and tax invoices.
--
-- 1. Refunds name the payment they give money back for (refund_of) and
--    can't be more than what is left of it.
-- 2. The deposit can pay for the rental or extra charges (method
--    'deposit'), and only what is still held can be used or returned.
-- 3. Every paid payment gets a receipt number (RC-000001, refunds
--    RF-000001).
-- 4. rental_settings gets the GST rate and the business details a tax
--    invoice needs (name, ABN, address).
-- 5. invoices: a numbered tax invoice for a booking, a snapshot of the
--    lines and GST at the time it was issued. Invoices are never
--    changed or deleted: void one (with a reason) and issue a new one.
--
-- Prices include GST (the Australian way): GST = total x rate / (100 + rate).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1-3. payments
-- ---------------------------------------------------------------------
alter table public.payments
  -- The payment this refund gives money back for. null for money in,
  -- and for refunds recorded before this migration.
  add column refund_of uuid references public.payments (id) on delete restrict,
  add column receipt_number text;

alter table public.payments drop constraint payments_method_check;
alter table public.payments
  add constraint payments_method_check check (method in ('card', 'cash', 'bank_transfer', 'deposit')),
  add constraint payments_refund_of_only_refunds check (refund_of is null or kind = 'refund'),
  -- A refund goes back by card, cash or bank transfer, and a deposit
  -- can't be paid from the deposit.
  add constraint payments_deposit_method_use check (
    method <> 'deposit' or kind in ('rental', 'extra_charge'));

create unique index payments_receipt_number_key on public.payments (receipt_number);
create index payments_refund_of_idx on public.payments (refund_of);

create sequence private.receipt_number_seq;
create sequence private.refund_number_seq;

-- Receipt numbers for payments already paid, oldest first.
update public.payments as payment
set receipt_number = numbered.number
from (
  select id,
    case when kind = 'refund' then 'RF-' || lpad(nextval('private.refund_number_seq')::text, 6, '0')
      else 'RC-' || lpad(nextval('private.receipt_number_seq')::text, 6, '0') end as number
  from (select id, kind from public.payments where status = 'paid' order by paid_at, created_at, id) as ordered
) as numbered
where payment.id = numbered.id;

-- How much of the deposit is still held for a booking: deposits paid,
-- minus deposits given back, minus what was paid from the deposit.
-- Pending payments from the deposit count too, so the same money can't
-- be used twice while one is still going through.
create or replace function private.deposit_held(target_booking_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(case
      when payment.kind = 'deposit' and payment.status = 'paid' then payment.amount
      when payment.method = 'deposit' and payment.status in ('paid', 'pending') then -payment.amount
      when payment.kind = 'refund' and payment.status in ('paid', 'pending') and original.kind = 'deposit'
        then -payment.amount
      else 0 end), 0)
  from public.payments as payment
  left join public.payments as original on original.id = payment.refund_of
  where payment.booking_id = target_booking_id;
$$;

revoke all on function private.deposit_held(uuid) from public;

-- Checks a new payment before it is saved. Runs before payments_stamp_paid
-- (triggers of the same timing run in name order).
create or replace function private.check_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  original public.payments%rowtype;
  already_refunded numeric;
  held numeric;
begin
  -- One payment at a time per booking, so two admins can't both refund
  -- or use the same money.
  perform 1 from public.bookings where id = new.booking_id for update;

  if new.kind = 'refund' then
    if new.refund_of is null then
      raise exception 'Pick the payment this refund is for.';
    end if;
    select * into original from public.payments where id = new.refund_of;
    if not found or original.booking_id <> new.booking_id then
      raise exception 'That payment isn''t on this booking.';
    end if;
    if original.kind = 'refund' then
      raise exception 'A refund can''t be refunded.';
    end if;
    if original.status <> 'paid' then
      raise exception 'Only a paid payment can be refunded.';
    end if;
    if original.method = 'deposit' then
      raise exception 'This was paid from the deposit. Give the deposit back instead.';
    end if;
    if new.method = 'deposit' then
      raise exception 'A refund goes back by card, cash or bank transfer.';
    end if;

    select coalesce(sum(amount), 0) into already_refunded
    from public.payments
    where refund_of = new.refund_of and status in ('paid', 'pending');

    if original.kind = 'deposit' then
      -- Only the part of the deposit that wasn't used can go back.
      held := private.deposit_held(new.booking_id);
      if new.amount > held then
        raise exception 'Only % of the deposit is still held.', to_char(held, 'FM$999,990.00');
      end if;
    end if;
    if new.amount > original.amount - already_refunded then
      raise exception 'Only % of this payment is left to refund.',
        to_char(original.amount - already_refunded, 'FM$999,990.00');
    end if;
  end if;

  if new.method = 'deposit' then
    held := private.deposit_held(new.booking_id);
    if new.amount > held then
      raise exception 'Only % of the deposit is held, so this can''t be paid from it.',
        to_char(held, 'FM$999,990.00');
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.check_payment() from public;

create trigger payments_check
before insert on public.payments
for each row execute function private.check_payment();

-- Same as before (20261223190100), plus the receipt number when the
-- payment becomes paid.
create or replace function private.stamp_payment_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.recorded_by := (select admin.id from public.admins as admin where admin.id = (select auth.uid()));
  end if;
  if new.status = 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;
  if tg_op = 'UPDATE' and old.status = 'paid' and new.status <> 'paid' then
    raise exception 'A paid payment can''t be changed. Record a refund instead.';
  end if;
  if new.status = 'paid' and new.receipt_number is null then
    if new.kind = 'refund' then
      new.receipt_number := 'RF-' || lpad(nextval('private.refund_number_seq')::text, 6, '0');
    else
      new.receipt_number := 'RC-' || lpad(nextval('private.receipt_number_seq')::text, 6, '0');
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_payment_paid() from public;

grant insert (booking_id, kind, method, amount, status, reference, note, refund_of)
  on public.payments to authenticated;

-- Money taken per day for the dashboard: money paid from the deposit was
-- already counted when the deposit came in, so it isn't counted again.
create or replace view public.dashboard_daily_revenue
with (security_invoker = true)
as
select
  calendar.day::date as day,
  coalesce(sum(
    case when payment.kind = 'refund' then -payment.amount else payment.amount end
  ), 0)::numeric(12, 2) as total
from generate_series(current_date - 29, current_date, interval '1 day') as calendar(day)
left join public.payments as payment
  on payment.status = 'paid'
  and payment.method <> 'deposit'
  and payment.paid_at >= calendar.day
  and payment.paid_at < calendar.day + interval '1 day'
group by calendar.day
order by calendar.day;

-- ---------------------------------------------------------------------
-- 4. GST and business details
-- ---------------------------------------------------------------------
-- Is this a real-looking ABN? The ATO check: take 1 from the first
-- digit, multiply the digits by 10, 1, 3, 5, ... 19, and the total must
-- divide by 89.
create or replace function private.is_valid_abn(abn text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  weights integer[] := array[10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  total integer := 0;
  digit integer;
begin
  if abn is null or abn !~ '^[0-9]{11}$' then
    return false;
  end if;
  for position in 1..11 loop
    digit := substr(abn, position, 1)::integer;
    if position = 1 then
      digit := digit - 1;
    end if;
    total := total + digit * weights[position];
  end loop;
  return total % 89 = 0;
end;
$$;

alter table public.rental_settings
  add column gst_rate numeric(4, 2) not null default 10,
  add column business_name text not null default 'Flux Car Rental',
  -- Australian Business Number: 11 digits. Needed before a tax invoice
  -- can be issued.
  add column business_abn text,
  add column business_address text,
  add column business_email text,
  add column business_phone text,
  add constraint rental_settings_gst_rate_range check (gst_rate between 0 and 30),
  add constraint rental_settings_business_name_length check (char_length(business_name) between 2 and 120),
  add constraint rental_settings_business_abn_valid check (business_abn is null or private.is_valid_abn(business_abn)),
  add constraint rental_settings_business_address_length
    check (business_address is null or char_length(business_address) <= 300),
  add constraint rental_settings_business_email_format
    check (business_email is null or business_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add constraint rental_settings_business_phone_length
    check (business_phone is null or char_length(business_phone) <= 30);

grant update (gst_rate, business_name, business_abn, business_address, business_email, business_phone)
  on public.rental_settings to authenticated;

-- ---------------------------------------------------------------------
-- 5. invoices
-- ---------------------------------------------------------------------
create sequence private.invoice_number_seq;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null default ('INV-' || lpad(nextval('private.invoice_number_seq')::text, 6, '0')),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  status text not null default 'issued',
  issued_at timestamptz not null default now(),
  issued_by uuid references public.admins (id) on delete set null,
  -- Copied when issued, so the invoice never changes afterwards.
  business_name text not null,
  business_abn text not null,
  business_address text,
  customer_name text not null,
  customer_email text not null,
  -- [{ "description": "...", "amount": 123.45 }, ...] (amounts include GST)
  lines jsonb not null,
  total numeric(12, 2) not null,
  gst_rate numeric(4, 2) not null,
  gst_amount numeric(12, 2) not null,
  -- Rental and charge payments received when it was issued (net of refunds).
  amount_paid numeric(12, 2) not null,
  void_reason text,
  voided_at timestamptz,
  voided_by uuid references public.admins (id) on delete set null,
  constraint invoices_status_check check (status in ('issued', 'void')),
  constraint invoices_lines_is_array check (jsonb_typeof(lines) = 'array'),
  constraint invoices_void_has_reason check (
    (status = 'void') = (void_reason is not null and voided_at is not null)),
  constraint invoices_void_reason_length check (void_reason is null or char_length(void_reason) between 3 and 500)
);

create unique index invoices_invoice_number_key on public.invoices (invoice_number);
-- Only one invoice in force per booking.
create unique index invoices_one_issued_per_booking on public.invoices (booking_id) where status = 'issued';
create index invoices_booking_id_idx on public.invoices (booking_id);
create index invoices_issued_at_idx on public.invoices (issued_at desc);
create index invoices_issued_by_idx on public.invoices (issued_by);
create index invoices_voided_by_idx on public.invoices (voided_by);

create trigger invoices_audit after insert or update or delete on public.invoices
for each row execute function private.log_row_change();

alter table public.invoices enable row level security;

create policy "Admins with payments.read can view invoices"
on public.invoices for select
to authenticated
using ((select private.has_permission('payments.read')));

-- Written only by issue_invoice() and void_invoice().
revoke all on public.invoices from anon, authenticated;
grant select on public.invoices to authenticated;

-- Issue a tax invoice for a booking, from its price and its charges
-- that aren't waived. Returns the new invoice's id.
create or replace function public.issue_invoice(target_booking_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking record;
  settings public.rental_settings%rowtype;
  invoice_lines jsonb := '[]'::jsonb;
  invoice_total numeric := 0;
  paid numeric;
  charge record;
  new_invoice_id uuid;
begin
  if not private.has_permission('payments.write') then
    raise exception 'You can''t issue invoices.' using errcode = '42501';
  end if;

  select b.*, customer.full_name as customer_name, customer.email as customer_email,
    car.make, car.model, car.plate_number
  into booking
  from public.bookings as b
  join public.users as customer on customer.id = b.user_id
  join public.cars as car on car.id = b.car_id
  where b.id = target_booking_id
  for update of b;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if booking.status not in ('confirmed', 'active', 'completed') then
    raise exception 'Only a confirmed, active or completed booking can be invoiced.';
  end if;
  if exists (select 1 from public.invoices where booking_id = target_booking_id and status = 'issued') then
    raise exception 'This booking already has an invoice. Void it first to issue a new one.';
  end if;

  select * into settings from public.rental_settings;
  if settings.business_abn is null then
    raise exception 'Add the business ABN on the Pricing page first. A tax invoice must show it.';
  end if;

  -- The rental
  invoice_lines := invoice_lines || jsonb_build_object(
    'description', 'Car hire: ' || booking.make || ' ' || booking.model || ' (' || booking.plate_number || '), '
      || booking.rental_days || case when booking.rental_days = 1 then ' day' else ' days' end
      || ' × ' || to_char(booking.daily_rate, 'FM$999,990.00'),
    'amount', booking.daily_rate * booking.rental_days);
  invoice_total := booking.daily_rate * booking.rental_days;

  if booking.discount_amount > 0 then
    invoice_lines := invoice_lines || jsonb_build_object('description', 'Discount', 'amount', -booking.discount_amount);
    invoice_total := invoice_total - booking.discount_amount;
  end if;

  -- Extra charges that aren't waived
  for charge in
    select description, amount from public.booking_charges
    where booking_id = target_booking_id and waived_at is null
    order by created_at
  loop
    invoice_lines := invoice_lines || jsonb_build_object('description', charge.description, 'amount', charge.amount);
    invoice_total := invoice_total + charge.amount;
  end loop;

  -- Rental and charge payments, minus their refunds. Deposits aren't
  -- income until used, so only money paid from the deposit counts.
  select coalesce(sum(case
      when payment.kind in ('rental', 'extra_charge') then payment.amount
      when payment.kind = 'refund' and original.kind in ('rental', 'extra_charge') then -payment.amount
      else 0 end), 0)
  into paid
  from public.payments as payment
  left join public.payments as original on original.id = payment.refund_of
  where payment.booking_id = target_booking_id and payment.status = 'paid';

  insert into public.invoices (booking_id, issued_by, business_name, business_abn, business_address,
    customer_name, customer_email, lines, total, gst_rate, gst_amount, amount_paid)
  values (target_booking_id,
    (select admin.id from public.admins as admin where admin.id = (select auth.uid())),
    settings.business_name, settings.business_abn, settings.business_address,
    booking.customer_name, booking.customer_email, invoice_lines, invoice_total, settings.gst_rate,
    round(invoice_total * settings.gst_rate / (100 + settings.gst_rate), 2), paid)
  returning id into new_invoice_id;

  return new_invoice_id;
end;
$$;

revoke all on function public.issue_invoice(uuid) from public, anon;
grant execute on function public.issue_invoice(uuid) to authenticated;

-- Void an invoice (it stays, marked void). The reason is kept on it.
create or replace function public.void_invoice(invoice_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('payments.write') then
    raise exception 'You can''t void invoices.' using errcode = '42501';
  end if;
  if reason is null or char_length(trim(reason)) < 3 then
    raise exception 'Say why the invoice is void (at least 3 characters).';
  end if;

  update public.invoices
  set status = 'void',
    void_reason = left(trim(reason), 500),
    voided_at = now(),
    voided_by = (select admin.id from public.admins as admin where admin.id = (select auth.uid()))
  where id = invoice_id and status = 'issued';
  if not found then
    raise exception 'Invoice not found, or it is already void.';
  end if;
end;
$$;

revoke all on function public.void_invoice(uuid, text) from public, anon;
grant execute on function public.void_invoice(uuid, text) to authenticated;
