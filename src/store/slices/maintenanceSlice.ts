// ---------------------------------------------------------------------
// State for the Maintenance page: the current page of rows, the filter,
// and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchMaintenance } from "@/services/maintenanceService";
import type { MaintenanceFilters, MaintenanceRow } from "@/services/maintenanceService";
import type { LoadStatus } from "@/types/lists";

interface MaintenanceState {
  rows: MaintenanceRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: MaintenanceFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: MaintenanceState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    status: "open",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of maintenance records from Supabase.
export const loadMaintenance = createAsyncThunk(
  "maintenance/loadMaintenance",
  async (filters: MaintenanceFilters) => {
    const result = await fetchMaintenance(filters);
    return result;
  },
);

const maintenanceSlice = createSlice({
  name: "maintenance",
  initialState,
  reducers: {
    // Changing the filter always goes back to page 1.
    setMaintenanceStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setMaintenancePage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadMaintenance.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadMaintenance.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadMaintenance.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load maintenance.";
    });
  },
});

export const { setMaintenanceStatusFilter, setMaintenancePage } = maintenanceSlice.actions;
export default maintenanceSlice.reducer;
