// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import verificationReducer from "./slices/verificationSlice";
import carLocationsReducer from "./slices/carLocationsSlice";
import driverLocationsReducer from "./slices/driverLocationsSlice";
import dashboardReducer from "./slices/dashboardSlice";
import complaintsReducer from "./slices/complaintsSlice";
import carQueriesReducer from "./slices/carQueriesSlice";
import carsReducer from "./slices/carsSlice";
import driversReducer from "./slices/driversSlice";
import adminsReducer from "./slices/adminsSlice";
import auditLogsReducer from "./slices/auditLogsSlice";
import notificationsReducer from "./slices/notificationsSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    verification: verificationReducer,
    carLocations: carLocationsReducer,
    driverLocations: driverLocationsReducer,
    dashboard: dashboardReducer,
    complaints: complaintsReducer,
    carQueries: carQueriesReducer,
    cars: carsReducer,
    drivers: driversReducer,
    admins: adminsReducer,
    auditLogs: auditLogsReducer,
    notifications: notificationsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
