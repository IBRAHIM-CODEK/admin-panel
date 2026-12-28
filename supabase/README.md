# Database (Supabase)

All database changes live in `supabase/migrations` as plain SQL files.
They run in filename order. Never edit a migration that has already been
applied to a shared project — add a new one instead.

| File                                                 | What it creates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261223000100_admin_access.sql`                    | `roles`, `permissions`, `role_permissions`, `admins`, the `private.has_permission()` helper, built-in roles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `20261223000200_users_cars_drivers.sql`              | `users`, `verification_requests`, `cars`, `drivers`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `20261223000300_operations.sql`                      | `car_locations`, `driver_locations`, latest-location views, `complaints`, `car_queries`, `notifications`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `20261223000400_audit_logs.sql`                      | `audit_logs` and the trigger that fills it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `20261223000500_dashboard_views.sql`                 | Read-only summary views for the Home charts (sign-ups, complaints per day, cars by status, by priority)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `20261223000600_super_admin_only.sql`                | Only the super admin can manage admins and roles (`private.is_super_admin()`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `20261223170628_invite_only_admins.sql`              | Invite-only admins: only the super admin adds admin rows; email lookup for the create-admin function                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `20261223180000_remove_drivers.sql`                  | Removes drivers (self-drive rental): driver tables, driver complaints and driver notifications                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `20261223190000_branches_and_car_details.sql`        | `branches` (pickup / return places) and rental details on `cars`: category, gearbox, fuel, price per day, odometer, home branch, paperwork dates, photo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `20261223190100_bookings_and_payments.sql`           | `bookings` (pricing, no double booking, status flow, car status kept in step), `payments` (never deleted; paid is final) and the revenue view for Home                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `20261223190200_maintenance.sql`                     | `maintenance_records` (services, repairs, inspections, tyres, cleaning); starting work takes the car off the road, finishing it puts it back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `20261223200000_roles_and_temporary_access.sql`      | `roles.manage` for admins who may manage roles (only permissions they have, never their own role); `create_role()`; `temporary_access` (extra permissions for up to 30 days, counted by `has_permission()`)                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `20261223210000_change_reasons.sql`                  | `audit_logs.reason`: the reason sent in the `x-change-reason` header is saved with every change; an admin's direct update or delete without a reason is refused (side effects and cascades are not)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `20261223220000_notification_targeting.sql`          | `user_devices` (one row per app install: platform and version, reported with `register_my_device()`); the `app_versions_in_use` view; the `app_versions` notification audience (`app_versions`, optional `app_platform`)                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `20261223230000_act_for_users_and_branch_cars.sql`   | New verification requests always start as pending (an insert can't approve itself); `set_branch_cars()` moves the picked cars to a branch and takes the others off it (needs `cars.write` and a reason)                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `20261224000000_verification_documents.sql`          | Private Storage bucket `verification-documents` (photos, PDF, .docx; 10 MB each) at `<user id>/<request id>/<file>`; `verification_documents` lists each request's files (5 at most; added or removed only while pending); storage policies: `verification.read` opens files, `verification.review` uploads and removes them                                                                                                                                                                                                                                                                                                                              |
| `20261224000100_complaint_handling.sql`              | Three complaint permissions: `complaints.write` (details, delete), `complaints.assign` (who handles it), `complaints.resolve` (the assignee changes status/resolution, adds notes, notifies the customer; super admin: any). Only admins who can resolve can be assigned; "resolved" needs a note. `complaint_activity` (history and notes), `admin_notifications` (the bell), `complaint_staff()`, `notify_complaint_customer()`                                                                                                                                                                                                                         |
| `20261224000200_unassign_finished_complaints.sql`    | A complaint that becomes resolved or closed is unassigned in the same save (it leaves the assignee's list; the history keeps who finished it). Already finished complaints are unassigned too. To reopen one, assign it to someone                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `20261224000300_archive_instead_of_delete.sql`       | Nothing is deleted for good: on users, cars, branches, complaints, car queries, notifications, maintenance, roles, admins and verification files a DELETE only sets `deleted_at` / `deleted_by` (a BEFORE DELETE trigger; delete policies still decide who may). Archived rows can't be edited; unique rules ignore them. `archive_record()`, `restore_archived()` and `archived_records()` (permission `archive.manage`) for the panel; the audit log says `archive` / `restore`. Archived admins are suspended and their open complaints unassigned                                                                                                     |
| `20261225000100_car_insurance_and_expiry_alerts.sql` | Cars get insurer, policy number, cover, excess, registration state and next service (date / km; `service_due_by_km` is worked out by the database). `send_expiry_reminders()` puts one bell message per car and item (registration, insurance, service) into the bell of every admin with `cars.write`, 30 days ahead (14 for a service date). The panel calls it about once an hour; it never sends the same reminder twice. It can also run from Supabase Cron                                                                                                                                                                                          |
| `20261225000200_rental_inspections_and_charges.sql`  | Customers get licence number/state/expiry and date of birth. `rental_settings` (one row, `pricing.manage`) holds the fees, minimum age and agreement text. `hand_over_car()` checks the driver (licence valid until return, old enough), saves the handover inspection and the signed agreement; `take_back_car()` saves the return inspection and adds late, fuel, extra-km, cleaning and damage charges to `booking_charges`. A booking only becomes active/completed through these two. Charges are never deleted; `waive_booking_charge()` (`payments.write`) waives one with a reason. Licence problems on upcoming bookings go to the bell          |
| `20261225000300_pricing_rules_and_fines.sql`         | `pricing_rules` (`pricing.manage`; never deleted, turned off) change a car's price per day by a percentage: seasons and weekend pickups add up, and only the biggest long-rental tier counts. Bookings keep `base_daily_rate` and a `pricing_note` naming the rules; a price set by hand is kept. `quote_booking()` gives the booking form the same price. `traffic_fines` (`fines.read` / `fines.write`) are matched to the rental that had the car at the time; `charge_fine_to_customer()` adds the fine plus the admin fee to that booking's charges. Fines are never deleted                                                                         |
| `20261225000400_payments_refunds_invoices_gst.sql`   | A refund names the payment it refunds (`refund_of`) and can't be more than what is left of it. Rental and charges can be paid from the deposit (method `deposit`); only the part still held can be used or given back. Paid payments get receipt numbers (RC-/RF-). `rental_settings` gets the GST rate and business details (ABN checked with the ATO rule). `issue_invoice()` makes a numbered tax invoice (a snapshot, GST-inclusive); `void_invoice()` voids it with a reason. Invoices are never edited or deleted                                                                                                                                   |
| `20261225000500_branch_operations.sql`               | Branches get a manager, email, parking spaces, after-hours returns (key drop box) and a one-way fee. `branch_hours` holds opening hours per weekday (set with `set_branch_hours()`); `check_booking_branch_hours()` lists pickups/returns outside them (a warning, not a block). A car returned to another branch gets that branch's one-way fee as an automatic charge at handover and moves to the return branch when it comes back. `car_transfers` moves cars between branches (planned -> in transit -> arrived; the car's branch changes on arrival); a car booked for pickup elsewhere can't be moved. Transfers are never deleted, only cancelled |
| `20261225000600_staff_and_admin_details.sql`         | `staff`: branch workers who don't use the panel (drivers, valets, mechanics, cleaners, desk staff). Each has a branch, a job and duties, an employment type (permanent full/part time, contract, casual) and the agency for contractors. Contracts need an end date; drivers and valets need a licence. Contract ends and licence expiries come up in `send_expiry_reminders()`. Staff are archived, never deleted. Admins get a phone, job title and home branch (super admin edits these)                                                                                                                                                               |
| `20261225000700_reports.sql`                         | Totals for the Reports and Analytics pages: `report_finance_summary()` (money in, refunds, net, GST on issued invoices, extra charges, fines, bookings), `report_finance_by_branch()`, `report_car_utilisation()` (share of the period each car was out on a rental) and `report_trends()` (per day, week or month). Each needs `reports.read`, returns totals only, counts days in Sydney time and refuses ranges over 3 years                                                                                                                                                                                                                           |
| `20261225000800_check_permission_before_insert.sql`  | Security fix P-1 (see `docs/security-review.md`): a first-running `a0_check_insert_permission` trigger on the ten tables whose other insert triggers run with the owner's rights. It checks the same permission as the insert policy, so a customer or an admin without it is refused before those triggers can run (they used to use up receipt numbers and answer questions in their error messages)                                                                                                                                                                                                                                                    |
| `20261226000100_customer_website.sql`                | The customer website (the `rental-website` repository): `site_*` functions for everything a customer does (catalog, quote, sign-up, profile, licence check with uploads, booking, cancelling, complaints, questions, inbox, fines, invoices), each checking the account status. Admin monitoring: `website_accounts` (signed up, last seen), `customer_activity`, `bookings.source`, `complaints.booking_id` and bell messages for new website requests. See "The customer website" below                                                                                                                                                                 |
| `20261227000300_website_tables_privileges.sql`       | Security fix: `website_accounts` and `customer_activity` lose the default Data API grants (anon and authenticated could insert, update, delete and truncate; TRUNCATE ignores Row Level Security). Admins keep `select`; the `site_*` functions still write them                                                                                                                                                                                                                                                                                                                                                                                          |
| `20261228100000_any_country.sql`                     | The business's country, currency, time zone, distance unit, tax (name, rate, number), financial year and the laws the website names are now in `rental_settings`, edited on the Pricing page. Renames `gst_*` to `tax_*` and `business_abn` to `business_tax_number`; issued invoices keep their own currency and tax. `private.business_time_zone()`, `business_today()`, `local_time_text()` and `format_money()` replace the Sydney and dollar helpers. `site_region()` gives the website the settings. **Deploy it together with both apps: older versions read the old column names**                                                                |
| `20261228200000_booking_messages.sql`                | When staff confirm or cancel a booking, a trigger puts a message in the customer's website inbox (`notifications.booking_id` says which booking). Skipped for customers without a website login and for changes the customer made. `site_my_inbox()` also returns `booking_id`. No email or text message is sent                                                                                                                                                                                                                                                                                                                                          |
| `*_sync_permissions.sql`                             | Generated by `pnpm permissions:sync` from `src/config/permissions.ts`. Don't edit by hand                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `seed.sql`                                           | Sample data for local development only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## How security works

1. **Row Level Security is on for every table.** With no matching policy, a
   query returns nothing.
2. **Only active admins get data.** A policy like
   `private.has_permission('users.read')` checks that the signed-in person
   has an `active` row in `admins` and that their role has that permission.
3. **Roles hold permissions.** Change what a role can do on the
   _Access Control_ page. The `super_admin` role is a system role and
   cannot be changed or deleted from the app.
4. **Only the super admin manages admins and roles.** Approving,
   editing and removing other admins, and creating, editing and deleting
   roles, check `private.is_super_admin()` (an active admin with the
   `super_admin` role), not a permission, so it can never be handed to
   another role. Other admins with `admins.read` can see the admin list.
5. **Admins are invite-only.** Customers sign up on the website, but
   nobody can sign up as an admin. The super admin adds a new admin
   (name, email, password, role) on the _All Admins_ page. That calls the
   `create-admin` Edge Function, which makes the login with the
   service-role key on the server and then adds the admin row as the
   super admin. A login without an active admin row only ever sees the
   "No admin access" page here. Nobody can add or edit their own admin
   row, so nobody can promote themselves, and customer and admin logins
   are kept apart (each refuses the other's email).
6. **The browser only ever uses the publishable (anon) key.** The
   service-role key must never be put in the frontend or in a `VITE_`
   variable.
7. **Everything is logged.** Inserts, updates and deletes on the main
   tables are written to `audit_logs` by a trigger. The log is read-only.

## Applying the migrations

This repo only allows pnpm, so run the Supabase CLI with `pnpm dlx`.
`supabase/config.jsonc` is already in the repo.

```powershell
# one time: sign in and link this folder to your project
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <your-project-ref>

# preview what will run, then apply (--remote = the linked project)
pnpm dlx supabase db push --remote --dry-run
pnpm dlx supabase db push --remote

# the Edge Function the "Add admin" form calls
pnpm dlx supabase functions deploy create-admin
```

Then, in the Supabase dashboard, open **Authentication → Sign In /
Providers** and turn off **Allow new users to sign up**. Admins are
invite-only; this is what stops strangers creating logins, including with
Google. (`supabase/config.jsonc` already has `enable_signup: false` for a
local Supabase.) Also set the minimum password length to 8 there, to
match the Add admin form.

The function gets `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
`SUPABASE_SERVICE_ROLE_KEY` from Supabase automatically. Don't copy the
service-role key anywhere else.

`db push` does not run `seed.sql` unless you add `--include-seed`. Don't
add it for a real project: the seed is sample data.

For a local database with sample data: `pnpm dlx supabase start` then
`pnpm dlx supabase db reset` (runs the migrations and `seed.sql`).

## Password reset emails

"Forgot your password?" on the Login page emails a link that opens
`/NewPassword`. In the Supabase dashboard:

1. **Authentication → URL Configuration → Redirect URLs:** add
   `http://localhost:5173/NewPassword`, and the same path on the panel's
   own address once it is hosted. Without it the link opens the Site URL
   instead.
2. **Authentication → Emails → SMTP Settings:** connect an email service.
   Until then Supabase only sends to members of the project's
   organization, and only a few emails an hour.

## Making the first admin

Sign-ups are off, so create the first login by hand: in the Supabase
dashboard open **Authentication → Users → Add user → Create new user**,
enter your email and a password, and tick **Auto confirm user**. Then
run this in the SQL editor with that email:

```sql
insert into public.admins (id, email, full_name, role_id, status)
select u.id, u.email, 'Owner', r.id, 'active'
from auth.users as u
join public.roles as r on r.name = 'super_admin'
where u.email = 'you@example.com'
on conflict (id) do update
  set role_id = excluded.role_id, status = 'active';
```

After that, add every other admin from the **All admins** page.

## The customer website

Customers use the website in the `rental-website` repository. It talks
to this database with the publishable key only, and never reads or
writes the tables directly: every page calls one `site_*` function
(`20261226000100_customer_website.sql`). Each function returns only
what customers may see and checks every rule itself.

| What               | Functions                                                                                                                   | Who       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | --------- |
| Catalog and prices | `site_branches`, `site_cars`, `site_car`, `site_quote`, `site_rental_terms`                                                 | anyone    |
| Account            | `site_start_customer_account`, `site_my_profile`, `site_update_my_profile`                                                  | signed in |
| Licence check      | `site_submit_verification`, `site_add_verification_file` (files go to `verification-documents/<customer id>/<request id>/`) | signed in |
| Bookings           | `site_book_car`, `site_my_bookings`, `site_my_booking`, `site_cancel_my_booking`, `site_my_invoice`                         | signed in |
| Help               | `site_raise_complaint`, `site_my_complaints`, `site_ask_question`, `site_my_questions`                                      | signed in |
| Messages and fines | `site_my_inbox`, `site_mark_inbox_read`, `site_my_fines`                                                                    | signed in |

The rules the website can't skip:

- **Account status** (set on the customer's page in this panel):
  `active` can do everything; `suspended` ("on hold") can look and
  cancel but not book, complain, ask or change details; `banned`
  ("closed") can do nothing. Archiving a customer closes the account.
- **Sign-up:** `site_start_customer_account` creates the `users` row.
  Admin logins are refused. A login whose email matches a customer an
  admin entered earlier is linked to that customer only when the email
  was really checked (Google, or a clicked confirmation email).
- **Booking:** licence checked (`verification_status = 'verified'`),
  licence, date of birth and minimum age, licence valid until the
  return, pickup 2 hours to 180 days ahead, at most 60 days, inside
  the branch's opening hours, the current agreement version signed with
  the account name, at most 3 upcoming bookings, no double booking. The
  booking is `pending` with `source = 'website'` until an admin
  confirms it. Payments are taken at the desk (no online payment yet).
- **Booking messages:** when staff confirm or cancel a booking, the
  customer gets a message in their website inbox, with the reason for a
  cancellation. It is not an email: they see it when they open the
  website. Customers without a website login get nothing, so call them.
- **Limits:** at most 5 open complaints and 5 open questions each.

What admins see:

- The bell: new booking requests and cancellations (`bookings.write`),
  licence checks (`verification.review`), complaints
  (`complaints.assign`) and questions (`queries.write`).
- The customer's page: when they signed up and were last seen on the
  website, and everything they did there (`customer_activity`).
- Bookings: a Website badge and a filter.
- The audit log: customers' own changes, with their email.

Before the website goes live on the hosted project:

1. **Sign-ups.** `enable_signup` is off because only admins used this
   project. Turn it on for customers. Admin access stays safe: it comes
   from the `admins` table, which only the super admin can write.
2. **Confirm email.** Turn on "Confirm email" (`enable_confirmations`),
   so nobody can sign up with someone else's address. Without it,
   Supabase marks every email as confirmed without checking, and the
   website then can't link a login to a customer an admin entered.
3. **Redirect URLs.** Add the website's address to the allowed
   redirect URLs (Google sign-in and the confirmation email return
   there).

## Getting ready for the customer app

The mobile app can use the same `site_*` functions. Also:

1. **GPS points** (`car_locations`) come from the cars' trackers through
   a trusted backend that uses the service-role key on the server.
2. **Payments** stay server-side (a payment provider webhook with the
   service-role key), never written by an app directly.
3. **Report the app version.** Each time the app opens (signed in),
   call `register_my_device` with a random id the app saves once per
   install, the platform (`ios` or `android`) and the version
   (`1.2.3`), plus the push token if there is one:

   ```ts
   await supabase.rpc("register_my_device", {
     device_key: installId,
     platform: "ios",
     app_version: "1.2.3",
     push_token: token,
   });
   ```

   This fills `user_devices`, which the Notifications page uses for
   "App versions" messages and the user page shows under "Customer app".

4. **Delivering notifications.** The delivery service reads sent
   notifications and sends them by audience: `all_users` to every
   device, `single_user` to that user's devices, and `app_versions` to
   devices whose `app_version` is in the list (and whose `platform`
   matches `app_platform`, when it is set).
