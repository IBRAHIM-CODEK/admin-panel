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
| P-3 | Low      | Search text was pasted into database filters unescaped                                                                                                             |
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

### P-3 Search text pasted into database filters (Low)

**Cause.** Eight search boxes built the filter by pasting the text in, e.g.
`` `full_name.ilike.%${search}%,email.ilike.%${search}%` ``. Commas and
brackets have a meaning in that filter language.

**What could happen.** Typing `Smith, John` broke the search with an error,
and crafted text could add conditions of its own. Row Level Security still
limited what could be seen, so no data leaked, but input should never change
the shape of a query.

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

_Filled in below as each fix lands._
