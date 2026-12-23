// ---------------------------------------------------------------------
// State for the Car complaints and Driver complaints pages.
//
// Both pages read from the same table, but each keeps its own rows and
// filters (state.complaints.car and state.complaints.driver) so going
// from one page to the other doesn't lose your search.
// Same pattern as usersSlice: change a filter -> the page dispatches
// loadComplaints -> the reducers below store the result.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchComplaints } from "@/services/complaintsService";
import type { ComplaintFilters, ComplaintRow } from "@/services/complaintsService";
import type { ComplaintSubject, LoadStatus } from "@/types/database";

// Everything one complaints page needs.
interface ComplaintListState {
  rows: ComplaintRow[];
  total: number;
  loadStatus: LoadStatus;
  error: string;
  filters: ComplaintFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

interface ComplaintsState {
  car: ComplaintListState;
  driver: ComplaintListState;
}

function createEmptyList(): ComplaintListState {
  return {
    rows: [],
    total: 0,
    loadStatus: "idle",
    error: "",
    filters: {
      search: "",
      status: "all",
      priority: "all",
      page: 1,
    },
    latestRequestId: "",
  };
}

const initialState: ComplaintsState = {
  car: createEmptyList(),
  driver: createEmptyList(),
};

// What loadComplaints needs: which page (car or driver) and its filters.
interface LoadComplaintsArgs {
  subjectType: ComplaintSubject;
  filters: ComplaintFilters;
}

// Load one page of complaints from Supabase.
export const loadComplaints = createAsyncThunk(
  "complaints/loadComplaints",
  async (args: LoadComplaintsArgs) => {
    const result = await fetchComplaints(args.subjectType, args.filters);
    return result;
  },
);

// Payload for the filter actions: which page, and the new value.
interface TextFilterPayload {
  subjectType: ComplaintSubject;
  value: string;
}

interface PagePayload {
  subjectType: ComplaintSubject;
  page: number;
}

const complaintsSlice = createSlice({
  name: "complaints",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setComplaintsSearch(state, action: PayloadAction<TextFilterPayload>) {
      const list = state[action.payload.subjectType];
      list.filters.search = action.payload.value;
      list.filters.page = 1;
    },
    setComplaintsStatusFilter(state, action: PayloadAction<TextFilterPayload>) {
      const list = state[action.payload.subjectType];
      list.filters.status = action.payload.value;
      list.filters.page = 1;
    },
    setComplaintsPriorityFilter(state, action: PayloadAction<TextFilterPayload>) {
      const list = state[action.payload.subjectType];
      list.filters.priority = action.payload.value;
      list.filters.page = 1;
    },
    setComplaintsPage(state, action: PayloadAction<PagePayload>) {
      const list = state[action.payload.subjectType];
      list.filters.page = action.payload.page;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadComplaints.pending, (state, action) => {
      const list = state[action.meta.arg.subjectType];
      list.loadStatus = "loading";
      list.error = "";
      list.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadComplaints.fulfilled, (state, action) => {
      const list = state[action.meta.arg.subjectType];
      if (action.meta.requestId !== list.latestRequestId) {
        return;
      }
      list.loadStatus = "succeeded";
      list.rows = action.payload.rows;
      list.total = action.payload.total;
    });
    builder.addCase(loadComplaints.rejected, (state, action) => {
      const list = state[action.meta.arg.subjectType];
      if (action.meta.requestId !== list.latestRequestId) {
        return;
      }
      list.loadStatus = "failed";
      list.error = action.error.message || "Could not load complaints.";
    });
  },
});

export const {
  setComplaintsSearch,
  setComplaintsStatusFilter,
  setComplaintsPriorityFilter,
  setComplaintsPage,
} = complaintsSlice.actions;
export default complaintsSlice.reducer;
