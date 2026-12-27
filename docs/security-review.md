# Security review (penetration test), December 2026

How it was done, what was found, and how each problem was fixed.
The fixes are in the `feature/security-hardening` branch.

## How it was tested

The attacks ran against a local copy of the database built from
`supabase/migrations` and `supabase/seed.sql` (PGlite, a real Postgres),
signed in as different people by setting the same JWT claims Supabase sets:

| Attacker                   | Who that is                                                                    |
| -------------------------- | ------------------------------------------------------------------------------ |
| anon                       | Nobody signed in, only the public (anon) key                                   |
| customer                   | A signed-in customer of the Flux app (customers share the same Supabase login) |
| suspended / archived admin | An admin who was switched off or removed, still holding a valid token          |
| viewer, support            | Real roles with few permissions                                                |
| desk lead                  | A custom role with `roles.manage` (can edit roles)                             |
| owner                      | The super admin, for things nobody should be able to do                        |

Round 1 read the database catalog (RLS on every table, privileges, functions,
views, storage). Round 2 tried, as each attacker, to read, add, change and
delete rows in every table, to call every database function, to raise their
own access, and to tamper with the audit log. Each "it worked" was then
checked by hand, to drop false alarms. The browser app and the `create-admin`
Edge Function were reviewed by reading the code, and the dependencies were
checked with `pnpm audit`.

## What was found

| #   | Severity | Problem                                                                                                                                                            |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P-1 | Medium   | Privileged checks ran before the permission check on new rows: any signed-in customer could use up receipt and refund numbers and learn things from error messages |
| P-2 | Medium   | Adding an admin with a customer's email took over the customer's login                                                                                             |
| P-3 | None     | Search text in database filters: a false alarm, see below                                                                                                          |
| P-4 | Low      | No Content Security Policy                                                                                                                                         |
| P-5 | Low      | `create-admin` sent raw database errors back                                                                                                                       |
| P-6 | Info     | The map sent the admin page's address to OpenStreetMap                                                                                                             |
| P-7 | Info     | Account settings to turn on in the Supabase dashboard                                                                                                              |

### P-1 Privileged checks ran before the permission check (Medium)

**Cause.** Ten tables check or fill in new rows with a `before insert`
trigger that runs as `security definer` (with the owner's rights):
`bookings`, `booking_charges`, `payments`, `car_transfers`, `staff`,
`traffic_fines`, `verification_documents`, `complaints`,
`maintenance_records` and `pricing_rules`. Postgres runs `before insert`
triggers _before_ it checks the Row Level Security policy. So when anyone
signed in (including a customer of the Flux app) tried to add a row, these
triggers ran with full rights first, and only then was the row refused.

**What an attacker could do.**

- Use up receipt and refund numbers: the payments trigger takes the next
  receipt number before the row is refused, and numbers taken are never
  given back. In the test, 25 refused attempts by a customer moved the
  receipt number from 46 to 71. Receipts would have gaps an auditor can't
  explain, and an attacker could do it as often as they like.
- Learn things from the error messages: whether a verification request
  exists, its status, which customer it belongs to (the file-folder check),
  whether a file was uploaded, and whether a branch is open.

### P-2 Adding an admin with a customer's email took over their login (Medium)

**Cause.** When the email already has a login, `create-admin` reuses it and
sets the new password, as long as the login is not already an admin. Customers
of the Flux app sign in with the same Supabase login, so a customer's email
passed that check.

**What could happen.** Adding an admin with a customer's email (a typo, or a
customer asking to be "added") would change the customer's password and turn
their login into an admin login, including any session already open in the
customer app.

### P-3 Search text in database filters (false alarm)

**Suspected cause.** Eight search boxes build their filter by putting the
text in, e.g. `` `full_name.ilike.%${search}%,email.ilike.%${search}%` ``.
Commas and brackets have a meaning in that filter language, so typed text
could break the search or add conditions of its own.

**Checked:** every one of them first passes the text through
`cleanSearchText()` (`src/lib/format.ts`), which replaces commas, brackets,
`%`, `*` and backslashes with spaces. Typing `Smith, John` searches for
`Smith  John`; nothing can change the filter. No change needed.

### P-4 No Content Security Policy (Low)

**Cause.** The page had no Content Security Policy. Supabase keeps the login
token in the browser's storage, where any script on the page can read it.

**What could happen.** No way to inject script was found (React escapes text,
there is no `innerHTML`, and photo and document links must start with
`https://`), so this is defence in depth: if a bug ever let script in, nothing
would stop it sending the token away.

### P-5 `create-admin` sent raw database errors back (Low)

**Cause.** Some error answers passed the database's own message through
(for example when reading the caller's admin row fails). Anyone signed in
can call the function, so table and constraint names could reach the caller.

### P-6 The map sent the admin page's address to OpenStreetMap (Info)

**Cause.** The map on the car and location pages is an OpenStreetMap
`<iframe>` with no referrer policy or sandbox, so OpenStreetMap was told the
address of the admin page it was shown on (including record IDs).

### P-7 Account settings to turn on in the Supabase dashboard (Info)

These are settings on the live project, not code, so they are listed for the
owner to decide:

- Multi-factor authentication for admin accounts.
- Leaked password protection (refuses passwords found in data breaches).
- A minimum password length of at least 12 for new passwords.
- Restricting the `create-admin` function's CORS to the app's own address
  once it has one (the function uses a bearer token, not cookies, so `*` does
  not allow cross-site request forgery; it is tidier, not urgent).

## What held up

These attacks were tried and failed, so no change was needed:

- Every table in `public` has Row Level Security on. No policy is just `true`.
  Anon has no policies and can't run any `public` function.
- All views run with the caller's rights (`security_invoker`). Every
  `security definer` function fixes its `search_path`.
- Customers, suspended admins and archived admins can't read or change any
  admin data; a suspended or archived admin can only see their own admin row.
- Nobody can raise their own access: making themselves super admin, adding
  permissions to their own role, giving themselves temporary access, adding
  permission keys, creating an admin, re-enabling a suspended admin, or
  creating a role with permissions they don't have. The last super admin
  can't suspend themselves.
- The audit log can't be edited, deleted or forged, even by the super admin,
  and it always records the real person who made a change.
- Every database function checks its permission first. The table names in
  the archive functions come from a fixed list and are quoted, and search text
  is passed as a value, so no SQL can be injected.
- Storage: only reviewers can upload or remove verification files, only
  readers can open them, and the bucket only takes images, PDFs and Word files
  up to 10 MB.
- The Login page only shows its own messages, so a crafted link can't make it
  show someone else's text.
- No service-role key is in the browser app or in git history; `.env` files
  are not committed. `pnpm audit` finds no known vulnerable packages.
- Downloads guard against spreadsheet formula injection (text starting with
  `=`, `+`, `-`, `@` is prefixed with `'`).

## How each problem was fixed

### P-1 fixed: check the permission first

Migration `20261225000800_check_permission_before_insert.sql` adds one more
`before insert` trigger, `a0_check_insert_permission`, to each of the ten
tables. Triggers of the same kind run in name order, so it runs before all
the others. It checks the same permission as the table's insert policy
(`payments.write` for payments, and so on) and refuses with
"You don't have permission to add this." before any privileged trigger runs.
It runs with the caller's rights, so our own database functions (which run
as the owner and check permissions themselves), migrations, the seed and the
service role are not affected, just as they are not affected by Row Level
Security.

**Retest.** The same 25 refused payments by a customer now leave the receipt
number where it was (46 before, 46 after; it was 71). Every customer,
suspended and archived admin insert into the ten tables gets the one generic
message. All 16 existing database test suites still pass (531 checks).

### P-2 fixed: never reuse a customer's login

`create-admin` now looks the email's login up in `users` (customers) before
reusing it, and refuses with "This email is a customer's login for the Flux
app. Use a different email for the admin." The password is never touched.
If either lookup (admins or customers) fails, it stops instead of carrying
on, so an error can't lead to changing a password it couldn't check.

**Retest.** The function's unit tests gained three cases (a customer's email
is refused and the password is not changed; a failed customer lookup stops;
a failed admin lookup stops). All 22 pass. **Not live yet:** the function on
the Supabase project changes only when it is deployed again.

### P-3: no change (false alarm, see above)

### P-4 fixed: a Content Security Policy

`contentSecurityPolicy.ts` (a small Vite plugin) adds a policy to
`index.html` when the app is built. Scripts may only come from the app's own
files (no inline scripts, no `eval`), data may only be sent to the app and
its Supabase project, frames only from OpenStreetMap, and plugins (`object`)
not at all. It is left out of the dev server, which needs an inline script
for hot reload.

**Retest** on the built app: Home, Car locations (with the map), Analytics
(charts) and Reports all work with no policy errors, and the Excel export's
lazily loaded code still builds a file. A script injected into the page did
not run, and a request to another site was blocked.

**Still to do on the host** (a `<meta>` policy can't do it): send the header
`Content-Security-Policy: frame-ancestors 'none'` so other sites can't show
the panel in a frame (clickjacking).

### P-5 fixed: no database messages to the caller

When reading the caller's own admin row fails, `create-admin` now answers
"Could not check your account. Please try again." and writes the database's
message to the function's log instead. The two new lookups in P-2 do the same.

### P-6 fixed: no referrer for the map

The map `<iframe>` has `referrerPolicy="no-referrer"`, so OpenStreetMap no
longer learns which admin page or record it is shown on. A sandbox was tried
as well, but it stops the map tiles loading, so it was left off.

### P-7: for the owner to decide

The dashboard settings listed under P-7 change the live Supabase project, so
they were not changed. They are worth turning on, MFA for admins first.

## Round 3: the attacks again, after the fixes

Every round 2 attack was run again against the fixed migrations. Nothing
got through that shouldn't: 0 unexpected results. The only results left are
the ones that are meant to work (support editing complaints and car queries,
which its role allows; suspended and archived admins seeing their own admin
row; a viewer using the read-only booking and complaint helpers its role
allows).

## Round 4: the customer website

The customer website (the `rental-website` repository) talks to the same
Supabase project, so its migration (`20261226000100_customer_website.sql`)
was attacked the same way, as a stranger, as a signed-in customer, as a
customer on hold, as a closed (banned) customer and as each kind of admin.

**What customers can reach.** Customers never touch tables directly: the
website only calls `site_*` functions. Five of them are meant to work for
anyone, signed in or not, because they show what is for hire:
`site_branches`, `site_cars`, `site_car`, `site_quote` and
`site_rental_terms`. They only return what the public site shows (no plate
history, no other customers, no internal notes). Everything else needs a
signed-in customer, and the database checks:

- the caller is a customer, not an admin (an admin login gets "use the
  admin panel");
- the account is active: on hold (suspended) can read but not book, edit
  details, send licence checks or raise anything; closed (banned) gets
  nothing at all;
- the row is the caller's own (bookings, invoices, payments, fines,
  complaints, questions, messages);
- the licence is checked before booking, and the rental agreement the
  customer signed is the current version.

**Licence photos.** Customers can only add files to their own pending
licence check (`<their id>/<request id>/...` in the private
`verification-documents` bucket). They can't read any files back, list the
bucket or add files to someone else's request. Only staff with
`verification.read` can open them.

**Monitoring and control from the admin panel.** Website bookings arrive as
_pending_ with a "Booking request from the website" notice, and staff confirm
or refuse them. Website activity (Users → Website activity) lists sign-ups,
booking requests, cancellations, licence checks, questions and complaints.
Putting a customer on hold or closing their account in the admin panel takes
effect on their next request: the website shows the hold or sends them to
"This account has been closed", and the database refuses the action even if
someone calls the function directly.

**Results.** The pen test's table sweep (every table, as a stranger, a
customer and held admins) now covers the website's tables too, and a new
sweep checks all 22 `site_*` functions: strangers can run only the five
catalog ones, calling any other one as a stranger is refused, and every
`security definer` function has a fixed `search_path`. It finished with
0 unexpected results. The customer suite (`customertest`: on hold, closed,
another customer's rows, admin logins, licence and agreement checks) and
every earlier suite pass. The website itself was checked too: no service-role key in the
build, a Content Security Policy in the built `index.html`, sign-in
redirects only to the site's own pages (a `/\evil.example` trick found in
this round is now refused), no `dangerouslySetInnerHTML`, and
`pnpm audit` finds no known vulnerabilities.

**For the owner to decide** (these change the live project, so they were
not changed):

- push the migration `20261226000100_customer_website.sql`;
- turn sign-ups on and **Confirm email** on, so a customer must own the
  address they sign up with;
- add the website's `/welcome` and `/new-password` pages to the allowed
  redirect URLs;
- on the website's host, send `Content-Security-Policy: frame-ancestors 'none'`.
