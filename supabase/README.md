# Database (Supabase)

All database changes live in `supabase/migrations` as plain SQL files.
They run in filename order. Never edit a migration that has already been
applied to a shared project — add a new one instead.

| File                                    | What it creates                                                                                             |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `20261223000100_admin_access.sql`       | `roles`, `permissions`, `role_permissions`, `admins`, the `private.has_permission()` helper, built-in roles |
| `20261223000200_users_cars_drivers.sql` | `users`, `verification_requests`, `cars`, `drivers`                                                         |
| `20261223000300_operations.sql`         | `car_locations`, `driver_locations`, latest-location views, `complaints`, `car_queries`, `notifications`    |
| `20261223000400_audit_logs.sql`         | `audit_logs` and the trigger that fills it                                                                  |
| `20261223000500_dashboard_views.sql`    | Read-only summary views for the Home charts (sign-ups, complaints per day, cars by status, by priority)     |
| `20261223000600_super_admin_only.sql`   | Only the super admin can manage admins and roles (`private.is_super_admin()`)                               |
| `seed.sql`                              | Sample data for local development only                                                                      |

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
5. **New sign-ups start as `pending`.** They can only see their own admin
   row until the super admin approves them on the _All Admins_ page.
   Nobody can edit their own admin row, so nobody can promote themselves.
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
```

`db push` does not run `seed.sql` unless you add `--include-seed`. Don't
add it for a real project: the seed is sample data.

For a local database with sample data: `pnpm dlx supabase start` then
`pnpm dlx supabase db reset` (runs the migrations and `seed.sql`).

## Making the first admin

Sign up once in the app, then run this in the Supabase SQL editor with
your email:

```sql
insert into public.admins (id, email, full_name, role_id, status)
select u.id, u.email, 'Owner', r.id, 'active'
from auth.users as u
join public.roles as r on r.name = 'super_admin'
where u.email = 'you@example.com'
on conflict (id) do update
  set role_id = excluded.role_id, status = 'active';
```

## Writing data from other apps

GPS points (`car_locations`, `driver_locations`) and customer-created
rows (complaints, queries, verification requests) are expected to come
from the customer and driver apps through a trusted backend that uses the
service-role key on the server. When those apps talk to Supabase
directly, add owner policies for them (for example
`user_id = (select auth.uid())`) in a new migration.
