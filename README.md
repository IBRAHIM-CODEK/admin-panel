# Flux Admin Panel

Admin panel for the Flux car rental business: manage users, cars, complaints,
queries, notifications and admin access. Data lives in Supabase.

Stack: React 19, TypeScript, Vite+ (`vp`), TanStack Router, Redux Toolkit,
Formik + Yup, shadcn/ui, Tailwind CSS, Supabase.

## Getting started

1. Install packages:

   ```powershell
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` and fill in your Supabase URL and
   **publishable** key (Supabase dashboard → Project Settings → API).
   Never put the service-role key in this project.

3. Set up the database: see [`supabase/README.md`](supabase/README.md). It
   explains how to apply the migrations and make yourself the first admin.

4. Start the app:

   ```powershell
   pnpm dev
   ```

## Scripts

| Command                 | What it does                                       |
| ----------------------- | -------------------------------------------------- |
| `pnpm dev`              | Start the dev server                               |
| `pnpm build`            | Type-check (`tsc -b`) and build for production     |
| `pnpm lint`             | Lint with Oxlint (type-aware)                      |
| `pnpm exec vp check`    | Format check + lint + type check                   |
| `pnpm permissions:sync` | Write a migration from `src/config/permissions.ts` |

## Folder structure

```
src/
  routes/              Pages. The file path is the URL (TanStack Router).
    _main.tsx          Layout + guard for signed-in admin pages
    _main/Users/       /Users (list) and /Users/$userId (details)
    _registration/     Login, ForgotPassword, NewPassword, AccessPending ("no access" screen)
  features/<name>/     Pieces used by one feature: form dialogs, dropdown options
  services/            All Supabase calls, one file per table/feature
  store/
    store.ts           Registers every slice
    hooks.ts           useAppDispatch, useAppSelector, useHasPermission
    slices/            One slice per list page (rows, filters, loading)
  components/
    ui/                shadcn/ui components (generated, don't edit by hand)
    shared/            PageHeader, SearchInput, TablePagination, StatusBadge...
    form/              Formik fields: TextField, SelectField, TextareaField
    layout/            AppSidebar (add new pages to NAV_SECTIONS here)
  config/permissions.ts  THE list of permissions (see "Adding a permission")
  types/database.ts    One TypeScript interface per database table
  types/lists.ts       PAGE_SIZE, PagedResult, LoadStatus (shared by list pages)
  lib/                 Small helpers (formatDate, getErrorMessage...)
    supabaseClient.ts  The one Supabase client the whole app uses
    routeGuards.ts     requireSession / requirePermission / requireSuperAdmin
scripts/
  sync-permissions.ts  Run by `pnpm permissions:sync`
supabase/
  functions/           Edge Functions (Deno), e.g. create-admin
  migrations/          SQL for every table, policy and trigger
  seed.sql             Sample data for local development
```

## How a list page works

Every list page (Users, Cars, Complaints, ...) follows the same steps.
`src/routes/_main/Users/index.tsx` is the best one to read first.

1. **Service** (`services/usersService.ts`): `fetchUsers(filters)` builds a
   Supabase query from the filters and returns `{ rows, total }`.
2. **Slice** (`store/slices/usersSlice.ts`): keeps `rows`, `total`,
   `loadStatus`, `errorMessage` and `filters`. The `loadUsers` thunk calls the
   service. Reducers like `setUsersSearch` change a filter.
3. **Page**: reads the slice with `useAppSelector`, and a `useEffect`
   dispatches `loadUsers(filters)` whenever the filters change.
4. **Form dialog** (`features/users/UserFormDialog.tsx`): a Formik form with
   a Yup schema that matches the database rules. On save it calls the
   service and then tells the page to reload.

Detail pages (`/Users/$userId`) load their data straight from the service
into local state, because no other page needs it.

### Conventions

- **Who can open a page** is checked in the route, before the page loads:
  `beforeLoad: () => requirePermission("users.read")`. Someone without
  that permission is sent to Home. Pages don't check it again.
- **Table rows:** `<LinkRow href="/Users/123">` for a row that opens another
  page (it shows an arrow), and `<SelectableRow onClick={...}>` for a row
  that opens a dialog or picks something on the same page. Buttons and
  links inside a row keep working on their own.
- **Errors:** slices keep the message in `errorMessage`; pages catch with
  `catch (error)` and show `getErrorMessage(error)`.
- **`void dispatch(...)`** means "start this and don't wait for it". The
  linter asks for it so a forgotten `await` is never an accident.
- **No magic numbers:** a number with a meaning gets a name at the top of
  the file, e.g. `const SEARCH_DELAY_MS = 300`.
- **Plain code over clever code:** `if`/`else` and `for` loops instead of
  nested ternaries or long `.reduce` chains.
- **Every update and delete needs a reason.** Ask for it with
  `<ChangeReasonField />` in edit forms, `<ConfirmDialog>` for buttons, or
  `<ReasonDialog>` for anything else, and pass it to the service, which sends
  it with `.setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason))`
  (see `src/lib/changeReason.ts`). The database saves it in the log next
  to the change, shows it on the Logs page, and refuses an admin's update or
  delete without one. Adding something new needs no reason.
- **Dates: always use dayjs.** Show them with the helpers in
  `src/lib/format.ts` (`formatDate`, `formatDateTime`, `formatTime`), and
  do date maths with dayjs too (`dayjs().add(1, "day")`,
  `dayjs(a).diff(b, "hour")`, `dayjs(a).isAfter(b)`), never `new Date()`.
- **Admins can do everything a customer can.** If a customer can do
  something in the app (send a verification document, raise a complaint,
  ask a question, book a car), an admin can do it for them from the panel:
  from the list page, or from the customer's own page with them already
  picked. Pick a customer with `<UserPickerField name="user_id" />`
  (search by name, email, phone or a pasted id).
- **Nothing is deleted for good.** "Delete" calls the service's delete
  function, which calls `archiveRecord(table, id, reason)`
  (`src/services/archiveService.ts`). The database keeps the row and marks
  it archived (`deleted_at`); even a plain DELETE sent by any client only
  archives. List and picker queries skip archived rows with
  `.is("deleted_at", null)`, so add that to every new list query on these
  tables. Admins with `archive.manage` restore records on the Archive page.
  A new table that should never lose rows gets the same treatment: add it
  to the list in the archive migration and in `ARCHIVABLE_TABLES`.
- **Uploaded files** go to a private Storage bucket, never a public one.
  Show them with a short-lived signed link (`createSignedUrls`), as the
  verification files do (`src/services/verificationService.ts`). The
  allowed types, size and count are in `src/lib/verificationDocuments.ts`
  and must match the bucket and table in the migration.

- **Complaints are handled by the person they are assigned to.** Admins
  with `complaints.assign` pick who handles one; only admins with
  `complaints.resolve` can be picked, and they get a message in the bell
  (top bar) plus a number next to Complaints in the sidebar. The assignee
  changes the status, writes the resolution note, adds notes and notifies
  the customer from the complaint page; everything is kept in the
  complaint's Activity. Contact the customer with the email and phone
  links on that page. Messages for one admin go in `admin_notifications`
  (written by the database, see the complaint handling migration).
- **Every action explains itself.** Three small pieces do this:
  - `<Hint text="...">` (`components/shared/Hint.tsx`) wraps a button and
    says, on hover or keyboard focus, what will happen if you click it.
    `ConfirmDialog` buttons get one by themselves (their description).
  - `help="..."` on `TextField`, `SelectField` and `TextareaField` adds a
    (?) next to the label for a longer explanation of what a field changes.
  - Each page's **Guide** button (added by `PageHeader`) shows the page's
    entry in `src/config/pageGuides.ts`. **When you add a page, add its
    guide there** (the key is the route id from `src/routeTree.gen.ts`).

## Permissions

Each admin has a role, and each role has permissions such as `users.read`
or `cars.write`. The database enforces them with Row Level Security. The
UI also hides buttons you can't use:

```tsx
const canEdit = useHasPermission("users.write");
```

Only the super admin can add, edit and remove admins (on the **All
admins** page) and give **Temporary access**: extra permissions for one
admin, for up to 30 days, with a reason. It ends by itself and can be
taken back early; the database counts it in `private.has_permission()`,
so every policy respects it.

Roles are managed on the **Roles** page, by the super admin and by
admins whose role has `roles.manage`. Role managers can only hand out
permissions their own role has, can't change their own role, and can
only delete roles nobody has, so they can't give themselves more power.
A new role is created with its permissions in one step (the
`create_role` database function). There is no
public sign-up: **Add admin** asks for the new admin's name, email,
password and role, and they sign in with that email and password (or
with Google, if the email is a Google account). The form calls the
`create-admin` Edge Function in `supabase/functions/create-admin`,
because creating a login needs the secret service-role key, which must
never be in the browser.

An admin who forgets their password uses **Forgot your password?** on the
Login page. Supabase emails a link that opens `/NewPassword`. This needs
two Supabase settings; see "Password reset emails" in
[supabase/README.md](supabase/README.md).

```tsx
const isSuperAdmin = useIsSuperAdmin();
```

### Adding a permission

Every permission is listed once, in `src/config/permissions.ts`.

1. Add an entry there:

   ```ts
   {
     key: "reports.read",           // "area.action", lowercase
     group: "Reports",              // heading on the Roles page
     description: "View reports",   // text next to its checkbox
     defaultRoles: ["admin"],       // built-in roles that get it straight away
   },
   ```

2. Run `pnpm permissions:sync`. It writes a new migration in
   `supabase/migrations` that adds the permission to the database and
   gives it to the super admin and the default roles. Commit that file.
3. Use it:
   - a page or button: `useHasPermission("reports.read")`
   - a sidebar link: `permission: "reports.read"` in `NAV_SECTIONS`
   - the database: `private.has_permission('reports.read')` in an RLS policy
4. Apply the migration (see `supabase/README.md`).

The key is type-checked: `useHasPermission("report.raed")` fails the
build. To rename a group or description, or remove a permission, edit
the list and run step 2 again. After a permission exists, the super
admin decides which roles have it on the Roles page; running
the sync again never undoes that.

## Git flow

- `main`: released code
- `develop`: integration branch
- `feature/<name>`: one branch per piece of work, branched from `develop`
  and merged back into it
