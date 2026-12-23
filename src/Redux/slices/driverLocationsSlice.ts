// ---------------------------------------------------------------------
// State for the Driver locations page. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchDriverLocations } from "@/services/locationsService";
import type { LocationFilters } from "@/services/locationsService";
import type { DriverLatestLocation, LoadStatus } from "@/types/database";

interface DriverLocationsState {
  rows: DriverLatestLocation[];
  total: number;
  loadStatus: LoadStatus;
  error: string;
  filters: LocationFilters;
  latestRequestId: string;
}

const initialState: DriverLocationsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  error: "",
  filters: { search: "", status: "all", page: 1 },
  latestRequestId: "",
};

export const loadDriverLocations = createAsyncThunk(
  "driverLocations/loadDriverLocations",
  async (filters: LocationFilters) => {
    const result = await fetchDriverLocations(filters);
    return result;
  },
);

const driverLocationsSlice = createSlice({
  name: "driverLocations",
  initialState,
  reducers: {
    setDriverLocationsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setDriverLocationsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setDriverLocationsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadDriverLocations.pending, (state, action) => {
      state.loadStatus = "loading";
      state.error = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadDriverLocations.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadDriverLocations.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.error = action.error.message || "Could not load driver locations.";
    });
  },
});

export const { setDriverLocationsSearch, setDriverLocationsStatusFilter, setDriverLocationsPage } =
  driverLocationsSlice.actions;
export default driverLocationsSlice.reducer;
