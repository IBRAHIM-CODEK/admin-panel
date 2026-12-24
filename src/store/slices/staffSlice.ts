// ---------------------------------------------------------------------
// State for the Staff page: the current page of rows, the filters,
// and whether we are loading. Same pattern as finesSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchStaff } from "@/services/staffService";
import type { StaffFilters, StaffRow } from "@/services/staffService";
import type { LoadStatus } from "@/types/lists";

interface StaffState {
  rows: StaffRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: StaffFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: StaffState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    branchId: "",
    job: "",
    employmentType: "",
    status: "current",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of staff from Supabase.
export const loadStaff = createAsyncThunk("staff/loadStaff", async (filters: StaffFilters) => {
  const result = await fetchStaff(filters);
  return result;
});

// Which filter changed, and its new value.
interface StaffFilterChange {
  name: "search" | "branchId" | "job" | "employmentType" | "status";
  value: string;
}

const staffSlice = createSlice({
  name: "staff",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setStaffFilter(state, action: PayloadAction<StaffFilterChange>) {
      state.filters[action.payload.name] = action.payload.value;
      state.filters.page = 1;
    },
    setStaffPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadStaff.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadStaff.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadStaff.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load staff.";
    });
  },
});

export const { setStaffFilter, setStaffPage } = staffSlice.actions;
export default staffSlice.reducer;
