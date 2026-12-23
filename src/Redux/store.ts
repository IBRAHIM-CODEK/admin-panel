// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import adminsReducer from "./slices/adminsSlice";
import auditLogsReducer from "./slices/auditLogsSlice";
import notificationsReducer from "./slices/notificationsSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    admins: adminsReducer,
    auditLogs: auditLogsReducer,
    notifications: notificationsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
