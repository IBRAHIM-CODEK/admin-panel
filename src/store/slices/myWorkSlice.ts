// ---------------------------------------------------------------------
// The signed-in admin's own to-do numbers, shown on every page:
//   - the bell in the top bar (their messages, and how many are unread)
//   - the number next to "Complaints" in the sidebar (open complaints
//     assigned to them)
// src/features/myWork/useRefreshMyWork.ts reloads these every minute;
// pages call loadMyWork() straight after a change that affects them.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { countMyOpenComplaints } from "@/services/complaintsService";
import {
  sendExpiryReminders,
  countMyUnreadNotifications,
  fetchMyNotifications,
} from "@/services/adminNotificationsService";
import type { AdminNotification } from "@/types/database";
import { clearSession } from "./authSlice";

interface MyWorkState {
  notifications: AdminNotification[];
  unreadCount: number;
  openComplaintCount: number;
}

const initialState: MyWorkState = {
  notifications: [],
  unreadCount: 0,
  openComplaintCount: 0,
};

export interface LoadMyWorkArgs {
  myAdminId: string;
  // Admins without "complaints.read" have no complaints to count.
  canSeeComplaints: boolean;
  // Also send any due registration / insurance / service reminders
  // first (see sendExpiryReminders). Done about once an hour.
  sendReminders: boolean;
}

// Load all three numbers at once.
export const loadMyWork = createAsyncThunk("myWork/load", async (args: LoadMyWorkArgs) => {
  let openComplaintCount = 0;
  if (args.canSeeComplaints) {
    openComplaintCount = await countMyOpenComplaints(args.myAdminId);
  }
  if (args.sendReminders) {
    // A failed reminder check must not hide the bell, so it is ignored
    // here; the next refresh tries again.
    try {
      await sendExpiryReminders();
    } catch {
      // ignored on purpose
    }
  }
  const notifications = await fetchMyNotifications();
  const unreadCount = await countMyUnreadNotifications();
  return { notifications, unreadCount, openComplaintCount };
});

const myWorkSlice = createSlice({
  name: "myWork",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadMyWork.fulfilled, (state, action) => {
      state.notifications = action.payload.notifications;
      state.unreadCount = action.payload.unreadCount;
      state.openComplaintCount = action.payload.openComplaintCount;
    });
    // On an error keep the old numbers; the next refresh tries again.

    // Signing out forgets them, so the next admin starts clean.
    builder.addCase(clearSession, () => initialState);
  },
});

export default myWorkSlice.reducer;
