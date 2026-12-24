// ---------------------------------------------------------------------
// State for the Car complaints page: the current page of rows, the
// filters, and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchComplaints } from "@/services/complaintsService";
import type {
  ComplaintAssignedFilter,
  ComplaintFilters,
  ComplaintRow,
} from "@/services/complaintsService";
import type { LoadStatus } from "@/types/lists";

interface ComplaintsState {
  rows: ComplaintRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: ComplaintFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: ComplaintsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    priority: "all",
    assigned: "all",
    page: 1,
  },
  latestRequestId: "",
};

export interface LoadComplaintsArgs {
  filters: ComplaintFilters;
  // The signed-in admin, for the "Assigned to me" filter.
  myAdminId: string;
}

// Load one page of complaints from Supabase.
export const loadComplaints = createAsyncThunk(
  "complaints/loadComplaints",
  async (args: LoadComplaintsArgs) => {
    const result = await fetchComplaints(args.filters, args.myAdminId);
    return result;
  },
);

const complaintsSlice = createSlice({
  name: "complaints",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setComplaintsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setComplaintsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setComplaintsPriorityFilter(state, action: PayloadAction<string>) {
      state.filters.priority = action.payload;
      state.filters.page = 1;
    },
    setComplaintsAssignedFilter(state, action: PayloadAction<ComplaintAssignedFilter>) {
      state.filters.assigned = action.payload;
      state.filters.page = 1;
    },
    setComplaintsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadComplaints.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadComplaints.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadComplaints.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load complaints.";
    });
  },
});

export const {
  setComplaintsSearch,
  setComplaintsStatusFilter,
  setComplaintsPriorityFilter,
  setComplaintsAssignedFilter,
  setComplaintsPage,
} = complaintsSlice.actions;
export default complaintsSlice.reducer;
