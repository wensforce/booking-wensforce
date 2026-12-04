import {
  clearGuestSession,
  ensureGuestCredits,
  getAccessToken,
} from "../utils/storage";

/**
 * Restores Redux auth on web and phone.
 * Calls GET /auth/me with the stored access token. The Axios interceptor
 * refreshes that token when it is expired and this device's refresh token is still valid.
 *
 * @returns {Promise<boolean>} whether the slice now has a user
 */
export async function restoreAuthSession() {
  const { default: store } = await import("../app/store/store");
  const {
    getUser,
    isLoggedIn,
    setUser,
    markSessionReady,
  } = await import("../app/store/slices/auth.slice");

  if (getUser(store.getState())) {
    await clearGuestSession();
    store.dispatch(markSessionReady());
    return true;
  }

  const token = await getAccessToken();
  if (!token) {
    await ensureGuestCredits();
    store.dispatch(markSessionReady());
    return false;
  }

  try {
    const { getMe } = await import("../api/auth.api");
    const data = await getMe();
    const user = data?.user ?? null;

    if (user && typeof user === "object") {
      await clearGuestSession();
      store.dispatch(setUser(user));
      return true;
    }
  } catch {
    // A failed refresh already cleared the stored access token.
    // Guest credits and unlocks stay as they were.
  }

  if (!isLoggedIn(store.getState())) {
    await ensureGuestCredits();
  }

  store.dispatch(markSessionReady());
  return isLoggedIn(store.getState());
}
