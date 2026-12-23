-- =====================================================================
-- Uploaded files for verification requests (photos of a licence,
-- passport scans...), up to 5 per request, 10 MB each.
--
-- The files live in the private Storage bucket "verification-documents"
-- at  <user id>/<request id>/<random name>. Nobody can open them by
-- link; the app asks for a short-lived signed link each time.
-- public.verification_documents lists them (name, type, size, who
-- uploaded), so a request knows its files.
--
-- The limits below must match src/features/verification/documentFiles.ts.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. The bucket. Storage itself refuses bigger files and other types.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'verification-documents',
  'verification-documents',
  false,
  10485760, -- 10 MB
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'image/avif', 'image/bmp', 'image/tiff',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- 2. The list of files.
-- ---------------------------------------------------------------------
create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  -- Where the file is in the bucket: <user id>/<request id>/<file>.
  storage_path text not null unique,
  -- The name the file had on the uploader's computer.
  file_name text not null,
  content_type text not null,
  size_bytes integer not null,
  -- The admin who uploaded it (null for a customer, from the app).
  uploaded_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),

  constraint verification_documents_file_name_check
    check (char_length(file_name) between 1 and 255),
  constraint verification_documents_size_check
    check (size_bytes between 1 and 10485760),
  constraint verification_documents_type_check
    check (content_type in (
      'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
      'image/avif', 'image/bmp', 'image/tiff',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ))
);

create index verification_documents_request_id_idx on public.verification_documents (request_id);
create index verification_documents_uploaded_by_idx on public.verification_documents (uploaded_by);

-- Before a file is listed: the request is still pending, it has room
-- for another file, the file sits in that request's folder and it
-- really was uploaded. Also stamps who uploaded it.
create or replace function private.check_verification_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  request record;
  file_count integer;
begin
  select verification_requests.id, verification_requests.user_id, verification_requests.status
  into request
  from public.verification_requests
  where verification_requests.id = new.request_id;

  if request.id is null then
    raise exception 'This verification request doesn''t exist.';
  end if;
  if request.status <> 'pending' then
    raise exception 'Files can only be added while the request is pending.';
  end if;

  select count(*) into file_count
  from public.verification_documents
  where verification_documents.request_id = new.request_id;
  if file_count >= 5 then
    raise exception 'A verification request can have at most 5 files.';
  end if;

  if new.storage_path not like request.user_id::text || '/' || request.id::text || '/%' then
    raise exception 'The file is not in this request''s folder.';
  end if;

  if not exists (
    select 1 from storage.objects
    where objects.bucket_id = 'verification-documents' and objects.name = new.storage_path
  ) then
    raise exception 'The file was not uploaded.';
  end if;

  new.uploaded_by := (select admins.id from public.admins where admins.id = (select auth.uid()));
  return new;
end;
$$;

revoke all on function private.check_verification_document() from public;

create trigger verification_documents_check
before insert on public.verification_documents
for each row execute function private.check_verification_document();

-- Files of a request that was already approved or rejected stay, so
-- the decision can always be checked later. (Deleting the whole request,
-- e.g. with its user, still removes them.)
create or replace function private.keep_reviewed_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.verification_requests
    where verification_requests.id = old.request_id
      and verification_requests.status <> 'pending'
  ) then
    raise exception 'Files of a request that was already reviewed can''t be removed.';
  end if;
  return old;
end;
$$;

revoke all on function private.keep_reviewed_documents() from public;

create trigger verification_documents_keep_reviewed
before delete on public.verification_documents
for each row execute function private.keep_reviewed_documents();

create trigger verification_documents_audit
after insert or update or delete on public.verification_documents
for each row execute function private.log_row_change();

-- Who can do what with the list.
alter table public.verification_documents enable row level security;

create policy "Verification readers can view files"
on public.verification_documents for select
to authenticated
using ((select private.has_permission('verification.read')));

create policy "Verification reviewers can add files"
on public.verification_documents for insert
to authenticated
with check ((select private.has_permission('verification.review')));

create policy "Verification reviewers can remove files"
on public.verification_documents for delete
to authenticated
using ((select private.has_permission('verification.review')));

revoke all on public.verification_documents from anon, authenticated;
grant select, delete on public.verification_documents to authenticated;
grant insert (request_id, storage_path, file_name, content_type, size_bytes)
  on public.verification_documents to authenticated;

-- ---------------------------------------------------------------------
-- 3. Who can do what with the files in the bucket.
-- A file can only go into the folder of an existing request:
-- <user id>/<request id>/...
-- ---------------------------------------------------------------------
create policy "Verification readers can open files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'verification-documents'
  and (select private.has_permission('verification.read'))
);

create policy "Verification reviewers can upload files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-documents'
  and (select private.has_permission('verification.review'))
  and exists (
    select 1 from public.verification_requests
    where verification_requests.user_id::text = (storage.foldername(objects.name))[1]
      and verification_requests.id::text = (storage.foldername(objects.name))[2]
      and verification_requests.status = 'pending'
  )
);

create policy "Verification reviewers can delete files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'verification-documents'
  and (select private.has_permission('verification.review'))
  and exists (
    select 1 from public.verification_requests
    where verification_requests.id::text = (storage.foldername(objects.name))[2]
      and verification_requests.status = 'pending'
  )
);
