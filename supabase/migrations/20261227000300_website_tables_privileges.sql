-- ---------------------------------------------------------------------
-- Security fix: the two tables the customer website added
-- (website_accounts and customer_activity, in
-- 20261226000100_customer_website.sql) kept Supabase's default table
-- privileges, so the anon and authenticated roles could insert, update,
-- delete and truncate them. Row Level Security already stopped every
-- row-level read and write (their only policy lets admins with
-- users.read select), but TRUNCATE ignores Row Level Security.
--
-- Every other table in this project revokes everything from the Data
-- API roles and grants back only what its policies use. Do the same
-- here: the admin panel only reads these tables, and the site_*
-- functions write them as the table owner (security definer), so they
-- don't need these grants either.
-- ---------------------------------------------------------------------
revoke all on public.website_accounts, public.customer_activity from anon, authenticated;
grant select on public.website_accounts, public.customer_activity to authenticated;
