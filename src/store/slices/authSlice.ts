// ---------------------------------------------------------------------
// Auth state: the Supabase session plus the signed-in admin's profile
// (their admin row, role name, permission keys and temporary access).
// ---------------------------------------------------------------------
import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Session, User } from "@supabase/supabase-js";
import type { Admin } from "@/types/database";
import type { MyAdminProfile, MyTemporaryAccess } from "@/services/adminProfileService";

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  admin: Admin | null;
  roleName: string;
  // Everything they may do now: their role + temporary access.
  permissions: string[];
  // Only their role's permissions.
  rolePermissions: string[];
  temporaryAccess: MyTemporaryAccess[];
  // True once we have loaded the admin profile for the current user.
  profileLoaded: boolean;
}

const initialState: AuthState = {
  session: null,
  user: null,
  loading: true,
  admin: null,
  roleName: "",
  permissions: [],
  rolePermissions: [],
  temporaryAccess: [],
  profileLoaded: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<Session | null>) {
      state.session = action.payload;
      if (action.payload === null) {
        state.user = null;
      } else {
        state.user = action.payload.user;
      }
      state.loading = false;
    },
    setAdminProfile(state, action: PayloadAction<MyAdminProfile>) {
      state.admin = action.payload.admin;
      state.roleName = action.payload.roleName;
      state.permissions = action.payload.permissions;
      state.rolePermissions = action.payload.rolePermissions;
      state.temporaryAccess = action.payload.temporaryAccess;
      state.profileLoaded = true;
    },
    clearSession(state) {
      state.session = null;
      state.user = null;
      state.loading = false;
      state.admin = null;
      state.roleName = "";
      state.permissions = [];
      state.rolePermissions = [];
      state.temporaryAccess = [];
      state.profileLoaded = false;
    },
  },
});

export const { setSession, setAdminProfile, clearSession } = authSlice.actions;
export default authSlice.reducer;
