// ---------------------------------------------------------------------
// State for the Home dashboard: the counts and two short lists.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  fetchDashboardCounts,
  fetchOldestPendingVerifications,
  fetchRecentOpenComplaints,
} from "@/services/dashboardService";
import type {
  DashboardAccess,
  DashboardComplaint,
  DashboardCounts,
  DashboardVerification,
} from "@/services/dashboardService";
import type { LoadStatus } from "@/types/database";

interface DashboardState {
  counts: DashboardCounts;
  complaints: DashboardComplaint[];
  verifications: DashboardVerification[];
  loadStatus: LoadStatus;
  error: string;
}

const initialState: DashboardState = {
  counts: {
    totalUsers: 0,
    pendingVerifications: 0,
    activeDrivers: 0,
    carsInUse: 0,
    totalCars: 0,
    openComplaints: 0,
    openQueries: 0,
  },
  complaints: [],
  verifications: [],
  loadStatus: "idle",
  error: "",
};

// Load everything the dashboard shows.
export const loadDashboard = createAsyncThunk(
  "dashboard/loadDashboard",
  async (access: DashboardAccess) => {
    const counts = await fetchDashboardCounts(access);

    let complaints: DashboardComplaint[] = [];
    if (access.complaints) {
      complaints = await fetchRecentOpenComplaints();
    }

    let verifications: DashboardVerification[] = [];
    if (access.verification) {
      verifications = await fetchOldestPendingVerifications();
    }

    return { counts, complaints, verifications };
  },
);

const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadDashboard.pending, (state) => {
      state.loadStatus = "loading";
      state.error = "";
    });
    builder.addCase(loadDashboard.fulfilled, (state, action) => {
      state.loadStatus = "succeeded";
      state.counts = action.payload.counts;
      state.complaints = action.payload.complaints;
      state.verifications = action.payload.verifications;
    });
    builder.addCase(loadDashboard.rejected, (state, action) => {
      state.loadStatus = "failed";
      state.error = action.error.message || "Could not load the dashboard.";
    });
  },
});

export default dashboardSlice.reducer;
