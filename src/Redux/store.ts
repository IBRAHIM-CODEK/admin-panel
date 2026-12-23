// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import verificationReducer from "./slices/verificationSlice";
import carLocationsReducer from "./slices/carLocationsSlice";
import driverLocationsReducer from "./slices/driverLocationsSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    verification: verificationReducer,
    carLocations: carLocationsReducer,
    driverLocations: driverLocationsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
