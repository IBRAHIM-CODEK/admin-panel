// ---------------------------------------------------------------------
// The Redux store. Each feature adds its reducer here.
// ---------------------------------------------------------------------
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import usersReducer from "./slices/usersSlice";
import complaintsReducer from "./slices/complaintsSlice";
import carQueriesReducer from "./slices/carQueriesSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    complaints: complaintsReducer,
    carQueries: carQueriesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
