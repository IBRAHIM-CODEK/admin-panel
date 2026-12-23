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

    // Chart data, again only for what this role can read.
    let dailySignups: DailyTotal[] = [];
    if (access.users) {
      dailySignups = await fetchDailySignups();
    }

    let carsByStatus: BreakdownTotal[] = [];
    if (access.cars) {
      carsByStatus = await fetchCarsByStatus();
    }

    let dailyComplaints: DailyComplaints[] = [];
    let complaintsByPriority: BreakdownTotal[] = [];
    if (access.complaints) {
      dailyComplaints = await fetchDailyComplaints();
      complaintsByPriority = await fetchOpenComplaintsByPriority();
    }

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
