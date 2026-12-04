import { logout } from "../api/auth.api";
import store from "../app/store/store";
import { clearUser } from "../app/store/slices/auth.slice";
import {
  clearGuestSession,
  clearSwipeTutorialSeen,
  clearTokens,
  ensureGuestCredits,
} from "../utils/storage";

/**
 * Ends this browser or phone on the server, then clears local auth
 * even when that request fails. Other devices stay logged in.
 *
 * @returns {Promise<void>}
 */
export async function logoutSession() {
  try {
    await logout();
  } catch {
    // Still drop local credentials below.
  }

  await clearTokens();
  store.dispatch(clearUser());
  await clearGuestSession();
  await clearSwipeTutorialSeen();
  await ensureGuestCredits();
}
