import { createSlice } from "@reduxjs/toolkit";

/**
 * @param {{ isAdmin: boolean, roleResolved: boolean }} state
 * @param {object | null} user
 */
function applyClientRole(state, user) {
  const role = user?.role;
  if (role === "admin" || role === "client") {
    state.isAdmin = role === "admin";
    state.roleResolved = true;
    return;
  }

  state.isAdmin = false;
  state.roleResolved = user == null;
}

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    sessionReady: false,
    isAdmin: false,
    roleResolved: false,
    roleError: null,
  },
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload ?? null;
      state.sessionReady = true;
      state.roleError = null;
      applyClientRole(state, state.user);
    },
    clearUser: (state) => {
      state.user = null;
      state.sessionReady = true;
      state.isAdmin = false;
      state.roleResolved = true;
      state.roleError = null;
    },
    markSessionReady: (state) => {
      state.sessionReady = true;
    },
    failRoleLookup: (state, action) => {
      state.roleResolved = true;
      state.isAdmin = false;
      state.roleError =
        typeof action.payload === "string" && action.payload.trim()
          ? action.payload.trim()
          : "Could not reach the server. Check that the API is running and try again.";
    },
    clearRoleLookup: (state) => {
      state.roleResolved = false;
      state.roleError = null;
    },
  },
});

export const { setUser, clearUser, markSessionReady, failRoleLookup, clearRoleLookup } =
  authSlice.actions;

export default authSlice.reducer;

/**
 * @param {{ auth: { user: object | null } }} state
 * @returns {object | null}
 */
export const getUser = (state) => state.auth.user;

/**
 * Account id on the auth user. Wishlist, unlocks, credits, and bookings
 * must be dropped when this changes.
 *
 * @param {object|null|undefined} user
 * @returns {string|null}
 */
export function clientIdFromUser(user) {
  const id = user && typeof user === "object" ? user.id : null;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

/**
 * @param {{ auth: { user: object | null } }} state
 * @returns {string|null}
 */
export const selectClientId = (state) => clientIdFromUser(state.auth.user);

/**
 * UI source of truth: true only after `setUser` (OTP verify or token restore).
 *
 * @param {{ auth: { user: object | null } }} state
 * @returns {boolean}
 */
export const isLoggedIn = (state) => state.auth.user != null;

/**
 * False until we have checked Redux and, if needed, the stored access token.
 *
 * @param {{ auth: { sessionReady?: boolean } }} state
 * @returns {boolean}
 */
export const isAuthReady = (state) => state.auth.sessionReady === true;

/**
 * True when the signed-in client has `role: "admin"`.
 *
 * @param {{ auth: { isAdmin?: boolean } }} state
 * @returns {boolean}
 */
export const selectIsAdmin = (state) => state.auth.isAdmin === true;

/**
 * False until login or profile has supplied `admin` or `client`.
 *
 * @param {{ auth: { roleResolved?: boolean } }} state
 * @returns {boolean}
 */
export const selectRoleResolved = (state) => state.auth.roleResolved === true;

/**
 * Set when the profile read that resolves admin vs client failed.
 *
 * @param {{ auth: { roleError?: string|null } }} state
 * @returns {string|null}
 */
export const selectRoleError = (state) =>
  typeof state.auth.roleError === "string" && state.auth.roleError.trim()
    ? state.auth.roleError
    : null;
