// ---------------------------------------------------------------------
// Database calls for identity verification requests.
// Approving or rejecting a request also updates the user's
// verification_status — a database trigger does that for us.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { DocumentType, VerificationRequest } from "@/types/database";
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
  // A https:// link to the photo of the document, or "".
  document_url: string;
}

// Add a request for a customer, as if they had sent it from the app.
// The database always starts it as pending; approve or reject it after.
export async function createVerificationRequest(input: VerificationRequestInput): Promise<void> {
  let documentUrl: string | null = input.document_url.trim();
  if (documentUrl === "") {
    documentUrl = null;
  }

  const { error } = await supabase.from("verification_requests").insert({
    user_id: input.user_id,
    document_type: input.document_type,
    document_number: input.document_number.trim(),
    document_url: documentUrl,
  });
  if (error) {
    throw new Error(error.message);
  }
}
