// ---------------------------------------------------------------------
// State for the Fines page: the current page of rows, the filters,
// and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchFines } from "@/services/finesService";
import type { FineFilters, FineRow } from "@/services/finesService";
import type { LoadStatus } from "@/types/lists";

interface FinesState {
  rows: FineRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: FineFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: FinesState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "open",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of fines from Supabase.
export const loadFines = createAsyncThunk("fines/loadFines", async (filters: FineFilters) => {
  const result = await fetchFines(filters);
  return result;
});

const finesSlice = createSlice({
  name: "fines",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setFinesSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setFinesStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setFinesPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadFines.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadFines.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadFines.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load fines.";
    });
  },
});

export const { setFinesSearch, setFinesStatusFilter, setFinesPage } = finesSlice.actions;
export default finesSlice.reducer;
