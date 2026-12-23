// ---------------------------------------------------------------------
// State for the All drivers page: the current page of rows, the filters,
// and whether we are loading. Works the same way as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchDrivers } from "@/services/driversService";
import type { DriverFilters, DriverWithCar } from "@/services/driversService";
import type { LoadStatus } from "@/types/database";

interface DriversState {
  rows: DriverWithCar[];
  total: number;
  loadStatus: LoadStatus;
  error: string;
  filters: DriverFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: DriversState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  error: "",
  filters: {
    search: "",
    status: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of drivers from Supabase.
export const loadDrivers = createAsyncThunk(
  "drivers/loadDrivers",
  async (filters: DriverFilters) => {
    const result = await fetchDrivers(filters);
    return result;
  },
);

const driversSlice = createSlice({
  name: "drivers",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setDriversSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setDriversStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setDriversPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadDrivers.pending, (state, action) => {
      state.loadStatus = "loading";
      state.error = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadDrivers.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadDrivers.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.error = action.error.message || "Could not load drivers.";
    });
  },
});

export const { setDriversSearch, setDriversStatusFilter, setDriversPage } = driversSlice.actions;
export default driversSlice.reducer;
