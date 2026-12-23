// ---------------------------------------------------------------------
// State for the All admins page. Same pattern as usersSlice:
// filters live here, loadAdmins fetches a page, reducers store it.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchAdmins } from "@/services/adminsService";
import type { AdminFilters, AdminWithRole } from "@/services/adminsService";
import type { LoadStatus } from "@/types/lists";

interface AdminsState {
  rows: AdminWithRole[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: AdminFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: AdminsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of admins from Supabase.
export const loadAdmins = createAsyncThunk("admins/loadAdmins", async (filters: AdminFilters) => {
  const result = await fetchAdmins(filters);
  return result;
});

const adminsSlice = createSlice({
  name: "admins",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setAdminsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setAdminsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setAdminsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadAdmins.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadAdmins.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadAdmins.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load admins.";
    });
  },
});

export const { setAdminsSearch, setAdminsStatusFilter, setAdminsPage } = adminsSlice.actions;
export default adminsSlice.reducer;
