// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import carsReducer from "./slices/carsSlice";
import driversReducer from "./slices/driversSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    cars: carsReducer,
    drivers: driversReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
