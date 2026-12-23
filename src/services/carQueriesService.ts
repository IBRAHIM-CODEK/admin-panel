// ---------------------------------------------------------------------
// All database calls for the "car_queries" table (questions users ask
// about cars). Every function throws an Error if Supabase fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { CarQuery, CarQueryStatus } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// The filters the Car queries page can apply.
export interface CarQueryFilters {
  search: string;
  // "all" or one of the query statuses
  status: string;
  page: number;
}

// A query plus the car plate, user name and answering admin's name.
export interface CarQueryRow extends CarQuery {
  car: { plate_number: string } | null;
  user: { full_name: string } | null;
  answered_admin: { full_name: string; email: string } | null;
}

// The related rows we ask Supabase to include with every query.
const CAR_QUERY_SELECT =
  "*, car:cars(plate_number), user:users(full_name), answered_admin:admins(full_name, email)";

// The values the answer form sends.
export interface CarQueryAnswerInput {
  answer: string;
  status: CarQueryStatus;
}

// Load one page of car queries that match the filters, newest first.
export async function fetchCarQueries(filters: CarQueryFilters): Promise<PagedResult<CarQueryRow>> {
  let query = supabase.from("car_queries").select(CAR_QUERY_SELECT, { count: "exact" });

  // Search by subject.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.ilike("subject", `%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  // Only ask for the rows on this page.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("created_at", { ascending: false })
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

  return { rows: data as CarQueryRow[], total: total };
}

// Save an answer and/or a new status.
// answered_by and answered_at are filled in by the database.
export async function answerCarQuery(
  queryId: string,
  input: CarQueryAnswerInput,
  reason: string,
): Promise<CarQueryRow> {
  // An empty answer box is saved as null.
  let answer: string | null = input.answer.trim();
  if (answer === "") {
    answer = null;
  }

  const { data, error } = await supabase
    .from("car_queries")
    .update({ answer: answer, status: input.status })
    .eq("id", queryId)
    .select(CAR_QUERY_SELECT)
    .single()
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as CarQueryRow;
}

export async function deleteCarQuery(queryId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from("car_queries")
    .delete()
    .eq("id", queryId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// The values the "Add question" form sends.
export interface CarQueryInput {
  user_id: string;
  // The car it is about, or "" for a general question.
  car_id: string;
  subject: string;
  message: string;
}

// Save a question a customer asked (by phone, at the counter...),
// as if they had sent it from the app. It starts as open.
export async function createCarQuery(input: CarQueryInput): Promise<void> {
  let carId: string | null = input.car_id;
  if (carId === "") {
    carId = null;
  }

  const { error } = await supabase.from("car_queries").insert({
    user_id: input.user_id,
    car_id: carId,
    subject: input.subject.trim(),
    message: input.message.trim(),
  });
  if (error) {
    throw new Error(error.message);
  }
}
