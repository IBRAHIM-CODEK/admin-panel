// ---------------------------------------------------------------------
// State for the Home dashboard: the counts, the chart data and two
// short lists.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  fetchDashboardCounts,
  fetchOldestPendingVerifications,
  fetchRecentOpenComplaints,
} from "@/services/dashboardService";
import {
  fetchCarsByStatus,
  fetchDailyComplaints,
  fetchDailySignups,
  fetchOpenComplaintsByPriority,
} from "@/services/dashboardChartsService";
import type {
  BreakdownTotal,
  DailyComplaints,
  DailyTotal,
} from "@/services/dashboardChartsService";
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
  // Chart data
  dailySignups: DailyTotal[];
  dailyComplaints: DailyComplaints[];
  carsByStatus: BreakdownTotal[];
  complaintsByPriority: BreakdownTotal[];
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
  dailySignups: [],
  dailyComplaints: [],
  carsByStatus: [],
  complaintsByPriority: [],
  loadStatus: "idle",
  error: "",
};

// Run a list request only when the role may read that data.
// Otherwise return an empty list without asking the database.
async function onlyIfAllowed<RowType>(
  allowed: boolean,
  loadRows: () => Promise<RowType[]>,
): Promise<RowType[]> {
  if (!allowed) {
    return [];
  }
  return loadRows();
}

// Load everything the dashboard shows.
export const loadDashboard = createAsyncThunk(
  "dashboard/loadDashboard",
  async (access: DashboardAccess) => {
    // Everything on the dashboard is requested at the same time, and we
    // wait for all of it together. Parts this role may not read are
    // skipped and come back empty straight away.
    const [
      counts,
      complaints,
      verifications,
      dailySignups,
      carsByStatus,
      dailyComplaints,
      complaintsByPriority,
    ] = await Promise.all([
      fetchDashboardCounts(access),
      onlyIfAllowed(access.complaints, fetchRecentOpenComplaints),
      onlyIfAllowed(access.verification, fetchOldestPendingVerifications),
      onlyIfAllowed(access.users, fetchDailySignups),
      onlyIfAllowed(access.cars, fetchCarsByStatus),
      onlyIfAllowed(access.complaints, fetchDailyComplaints),
      onlyIfAllowed(access.complaints, fetchOpenComplaintsByPriority),
    ]);

    return {
      counts,
      complaints,
      verifications,
      dailySignups,
      dailyComplaints,
      carsByStatus,
      complaintsByPriority,
    };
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
      state.dailySignups = action.payload.dailySignups;
      state.dailyComplaints = action.payload.dailyComplaints;
      state.carsByStatus = action.payload.carsByStatus;
      state.complaintsByPriority = action.payload.complaintsByPriority;
    });
    builder.addCase(loadDashboard.rejected, (state, action) => {
      state.loadStatus = "failed";
      state.error = action.error.message || "Could not load the dashboard.";
    });
  },
});

export default dashboardSlice.reducer;
