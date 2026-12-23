// ---------------------------------------------------------------------
// Database calls for identity verification requests.
// Approving or rejecting a request also updates the user's
// verification_status — a database trigger does that for us.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import {
  DOCUMENT_LINK_SECONDS,
  DOCUMENTS_BUCKET,
  getDocumentContentType,
  makeStorageFileName,
} from "@/lib/verificationDocuments";
import type { DocumentType, VerificationDocument, VerificationRequest } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// A request together with the name and email of the user who sent it.
export interface VerificationRow extends VerificationRequest {
  user: {
    full_name: string;
    email: string;
  } | null;
}

export interface VerificationFilters {
  // Searches the user's name.
  search: string;
  // "all", "pending", "approved" or "rejected"
  status: string;
  // "all" or a document type
  documentType: string;
  page: number;
}

export async function fetchVerificationRequests(
  filters: VerificationFilters,
): Promise<PagedResult<VerificationRow>> {
  // "users!inner" means: only return requests whose user matches the
  // user filters below (needed for searching by the user's name).
  let query = supabase
    .from("verification_requests")
    .select("*, user:users!inner(full_name, email)", { count: "exact" });

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.ilike("user.full_name", `%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.documentType !== "all") {
    query = query.eq("document_type", filters.documentType);
  }

  // Oldest first, so the requests waiting longest are reviewed first.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("created_at", { ascending: true })
    // Rows with the same created_at are sorted by id, so a row never
    // shows on two pages (or on none).
    .order("id")
    .range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as VerificationRow[], total: total };
}

// note is why the admin approved it; it is kept in the audit log.
export async function approveVerification(requestId: string, note: string): Promise<void> {
  const { error } = await supabase
    .from("verification_requests")
    .update({ status: "approved", rejection_reason: null })
    .eq("id", requestId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(note));
  if (error) {
    throw new Error(error.message);
  }
}

// The reason is shown to the user and is also kept in the audit log.
export async function rejectVerification(requestId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from("verification_requests")
    .update({ status: "rejected", rejection_reason: reason.trim() })
    .eq("id", requestId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// The values the "Add request" form sends.
export interface VerificationRequestInput {
  user_id: string;
  document_type: DocumentType;
  document_number: string;
}

// Add a request for a customer, as if they had sent it from the app.
// The database always starts it as pending; approve or reject it after.
// Returns the new request (its files are uploaded after, with
// uploadVerificationDocuments).
export async function createVerificationRequest(
  input: VerificationRequestInput,
): Promise<VerificationRequest> {
  const { data, error } = await supabase
    .from("verification_requests")
    .insert({
      user_id: input.user_id,
      document_type: input.document_type,
      document_number: input.document_number.trim(),
    })
    .select("*")
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as VerificationRequest;
}

// --- Files of a request ---

// A file plus a short-lived link to open it (null if the link failed).
export interface VerificationDocumentWithLink extends VerificationDocument {
  link: string | null;
}

// The request's files, oldest first, each with a link that works for
// 10 minutes (the bucket is private, so plain links don't work).
export async function fetchVerificationDocuments(
  requestId: string,
): Promise<VerificationDocumentWithLink[]> {
  const { data, error } = await supabase
    .from("verification_documents")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  const documents = data as VerificationDocument[];
  if (documents.length === 0) {
    return [];
  }

  const paths = documents.map((document) => document.storage_path);
  const { data: links, error: linkError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrls(paths, DOCUMENT_LINK_SECONDS);
  if (linkError) {
    throw new Error(linkError.message);
  }

  const result: VerificationDocumentWithLink[] = [];
  for (const document of documents) {
    let link: string | null = null;
    for (const signed of links) {
      if (signed.path === document.storage_path && signed.error === null) {
        link = signed.signedUrl;
      }
    }
    result.push({ ...document, link: link });
  }
  return result;
}

// Upload one file and add it to the request's list. If the list
// refuses it (request no longer pending, too many files...), the
// uploaded file is removed again.
async function uploadOneDocument(request: VerificationRequest, file: File): Promise<void> {
  const contentType = getDocumentContentType(file);
  // Files go in the request's own folder: <user id>/<request id>/...
  const storagePath = `${request.user_id}/${request.id}/${makeStorageFileName(file.name)}`;

  // A copy of the file labelled with the right type: some browsers don't
  // know a file's type (HEIC photos on Windows), and the bucket checks it.
  const labelledFile = file.slice(0, file.size, contentType);

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, labelledFile, { contentType: contentType, upsert: false });
  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { error } = await supabase.from("verification_documents").insert({
    request_id: request.id,
    storage_path: storagePath,
    file_name: file.name,
    content_type: contentType,
    size_bytes: file.size,
  });
  if (error) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([storagePath]);
    throw new Error(error.message);
  }
}

// Upload files to a pending request, one after another. Returns one
// message per file that failed ("" list = all uploaded), so a problem
// with one file doesn't lose the others.
export async function uploadVerificationDocuments(
  request: VerificationRequest,
  files: File[],
): Promise<string[]> {
  const problems: string[] = [];
  for (const file of files) {
    try {
      await uploadOneDocument(request, file);
    } catch (error) {
      let message = "Upload failed";
      if (error instanceof Error) {
        message = error.message;
      }
      problems.push(`${file.name}: ${message}`);
    }
  }
  return problems;
}

// Remove a file from a pending request (kept in the logs with the reason).
export async function deleteVerificationDocument(
  document: VerificationDocument,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("verification_documents")
    .delete()
    .eq("id", document.id)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  // The list no longer shows it; now delete the file itself.
  const { error: removeError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .remove([document.storage_path]);
  if (removeError) {
    throw new Error(removeError.message);
  }
}
