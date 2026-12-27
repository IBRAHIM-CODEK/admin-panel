// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import verificationReducer from "./slices/verificationSlice";
import carLocationsReducer from "./slices/carLocationsSlice";
import dashboardReducer from "./slices/dashboardSlice";
import complaintsReducer from "./slices/complaintsSlice";
import carQueriesReducer from "./slices/carQueriesSlice";
import carsReducer from "./slices/carsSlice";
import adminsReducer from "./slices/adminsSlice";
import auditLogsReducer from "./slices/auditLogsSlice";
import archiveReducer from "./slices/archiveSlice";
import notificationsReducer from "./slices/notificationsSlice";
import bookingsReducer from "./slices/bookingsSlice";
import paymentsReducer from "./slices/paymentsSlice";
import finesReducer from "./slices/finesSlice";
import staffReducer from "./slices/staffSlice";
import reportPeriodReducer from "./slices/reportPeriodSlice";
import maintenanceReducer from "./slices/maintenanceSlice";
import myWorkReducer from "./slices/myWorkSlice";
import websiteActivityReducer from "./slices/websiteActivitySlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    verification: verificationReducer,
    carLocations: carLocationsReducer,
    dashboard: dashboardReducer,
    complaints: complaintsReducer,
    carQueries: carQueriesReducer,
    cars: carsReducer,
    admins: adminsReducer,
    auditLogs: auditLogsReducer,
    archive: archiveReducer,
    notifications: notificationsReducer,
    bookings: bookingsReducer,
    payments: paymentsReducer,
    fines: finesReducer,
    staff: staffReducer,
    reportPeriod: reportPeriodReducer,
    maintenance: maintenanceReducer,
    myWork: myWorkReducer,
    websiteActivity: websiteActivityReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
