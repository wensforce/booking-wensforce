import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

/** SecureStore / localStorage key for the JWT access token. */
const ACCESS_TOKEN_KEY = "accessToken";
/**
 * Refresh token for this browser or phone.
 * Web also receives it as an httpOnly cookie. Phone cannot store that cookie,
 * so both platforms keep the same value here and send it when refreshing.
 */
const REFRESH_TOKEN_KEY = "refreshToken";
const GUEST_CREDITS_KEY = "guestCredits";
const GUEST_UNLOCKED_IDS_KEY = "guestUnlockedIds";
/** Seen-flag for the bodyguard listing swipe tutorial. */
export const LISTING_SWIPE_TUTORIAL_KEY = "swipeTutorialSeen";
/** Seen-flag for the service type (categories) swipe tutorial. */
export const CATEGORY_SWIPE_TUTORIAL_KEY = "categorySwipeTutorialSeen";
/** Legacy key — profile payloads are no longer persisted for guests. */
const LEGACY_GUEST_UNLOCKED_PROFILES_KEY = "guestUnlockedProfiles";

/**
 * Used when `EXPO_PUBLIC_DEFAULT_CREDIT` is missing at bundle time.
 * Expo inlines that env var; restart Metro after changing `.env`.
 */
const FALLBACK_GUEST_CREDITS = 6;

/**
 * Seeded only when the guest credits key is missing.
 * Set `EXPO_PUBLIC_DEFAULT_CREDIT` in the frontend `.env`.
 *
 * @returns {number}
 */
export function resolveDefaultGuestCredits() {
  const raw = process.env.EXPO_PUBLIC_DEFAULT_CREDIT;
  if (typeof raw === "string" && raw.trim() !== "") {
    const amount = Number(raw);
    if (Number.isFinite(amount) && amount >= 0) {
      return Math.trunc(amount);
    }
  }

  return FALLBACK_GUEST_CREDITS;
}

export const DEFAULT_GUEST_CREDITS = resolveDefaultGuestCredits();

/** Native SecureStore options — token readable while the device is unlocked. */
const SECURE_STORE_OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED,
};

/**
 * @param {unknown} value
 * @returns {value is string}
 */
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * @param {string} key
 * @returns {Promise<string|null>}
 */
async function readPersistedValue(key) {
  if (Platform.OS === "web") {
    return typeof window !== "undefined" ? localStorage.getItem(key) : null;
  }

  return SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS);
}

/**
 * @param {string} key
 * @param {string} value
 * @returns {Promise<void>}
 */
async function writePersistedValue(key, value) {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return;
    localStorage.setItem(key, value);
    return;
  }

  await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
}

/**
 * @param {string} key
 * @returns {Promise<void>}
 */
async function removePersistedValue(key) {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return;
    localStorage.removeItem(key);
    return;
  }

  await SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS);
}

/**
 * @param {unknown} value
 * @returns {number|null}
 */
function parseStoredCredits(value) {
  if (value == null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * Reads the stored access token.
 *
 * Uses `expo-secure-store` on iOS/Android and `localStorage` on web.
 *
 * @returns {Promise<string|null>}
 */
export const getAccessToken = async () => {
  return readPersistedValue(ACCESS_TOKEN_KEY);
};

/**
 * Persists the access token after a successful login.
 *
 * @param {string} accessToken - JWT or session token from the auth API.
 * @returns {Promise<void>}
 */
export const setTokens = async (accessToken) => {
  if (!isNonEmptyString(accessToken)) {
    throw new Error("Cannot store an empty access token.");
  }

  await writePersistedValue(ACCESS_TOKEN_KEY, accessToken.trim());
};

/**
 * Removes the stored access token on logout.
 *
 * @returns {Promise<void>}
 */
export const clearTokens = async () => {
  await removePersistedValue(ACCESS_TOKEN_KEY);
  await removePersistedValue(REFRESH_TOKEN_KEY);
};

/**
 * @returns {Promise<string|null>}
 */
export const getRefreshToken = async () => {
  return readPersistedValue(REFRESH_TOKEN_KEY);
};

/**
 * @param {string|null|undefined} refreshToken
 * @returns {Promise<void>}
 */
export const setRefreshToken = async (refreshToken) => {
  if (!isNonEmptyString(refreshToken)) return;
  await writePersistedValue(REFRESH_TOKEN_KEY, refreshToken.trim());
};

/**
 * @returns {Promise<number|null>}
 */
export const getGuestCredits = async () => {
  const raw = await readPersistedValue(GUEST_CREDITS_KEY);
  return parseStoredCredits(raw);
};

/**
 * @param {number|string} guestCredits
 * @returns {Promise<number>}
 */
export const setGuestCredits = async (guestCredits) => {
  const amount = Number(guestCredits);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Cannot store invalid guest credits.");
  }

  const stored = String(Math.trunc(amount));
  await writePersistedValue(GUEST_CREDITS_KEY, stored);
  return Number(stored);
};

/**
 * Writes default guest credits only when the key is missing.
 *
 * @param {number} [defaultCredits]
 * @returns {Promise<number>}
 */
export const ensureGuestCredits = async (defaultCredits) => {
  const existing = await getGuestCredits();
  if (existing !== null) return existing;

  const fallback = resolveDefaultGuestCredits();
  const seed =
    defaultCredits === undefined ? fallback : Number(defaultCredits);
  const amount =
    Number.isFinite(seed) && seed >= 0 ? Math.trunc(seed) : fallback;

  return setGuestCredits(amount);
};

/**
 * @returns {Promise<void>}
 */
export const clearGuestCredits = async () => {
  await removePersistedValue(GUEST_CREDITS_KEY);
};

/**
 * Guest unlocks store ids only — never full profile payloads or API results.
 *
 * @returns {Promise<string[]>}
 */
export const getGuestUnlockedIds = async () => {
  const raw = await readPersistedValue(GUEST_UNLOCKED_IDS_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === "string" && id.trim());
  } catch {
    return [];
  }
};

/**
 * @param {string} profileId
 * @returns {Promise<string[]>}
 */
export const addGuestUnlockedId = async (profileId) => {
  if (!isNonEmptyString(profileId)) {
    throw new Error("Cannot record an unlock without a profile id.");
  }

  const current = await getGuestUnlockedIds();
  if (current.includes(profileId)) return current;

  const next = [...current, profileId.trim()];
  await writePersistedValue(GUEST_UNLOCKED_IDS_KEY, JSON.stringify(next));
  return next;
};

/**
 * @returns {Promise<void>}
 */
export const clearGuestUnlockedIds = async () => {
  await removePersistedValue(GUEST_UNLOCKED_IDS_KEY);
  await removePersistedValue(LEGACY_GUEST_UNLOCKED_PROFILES_KEY);
};

/**
 * First-run tutorial flag for the swipeable listing carousel.
 * Written to both stores: `localStorage` (web) / AsyncStorage (native's
 * localStorage equivalent) and `expo-secure-store` (native; unavailable on web).
 * Read as "seen" if either store has it.
 *
 * @returns {Promise<boolean>}
 */
export const hasSeenSwipeTutorial = async (
  flagKey = LISTING_SWIPE_TUTORIAL_KEY,
) => {
  let storageAvailable = false;

  try {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        storageAvailable = true;
        if (localStorage.getItem(flagKey) === "1") return true;
      }
    } else {
      try {
        storageAvailable = true;
        if ((await AsyncStorage.getItem(flagKey)) === "1") {
          return true;
        }
      } catch {
        // Fall through to SecureStore.
      }

      try {
        storageAvailable = true;
        if (
          (await SecureStore.getItemAsync(
            flagKey,
            SECURE_STORE_OPTIONS,
          )) === "1"
        ) {
          return true;
        }
      } catch {
        // Ignore.
      }
    }
  } catch {
    // Ignore.
  }

  // If no store could be read at all, don't nag the user with the tutorial.
  return !storageAvailable;
};

/**
 * Persists the "seen" flag in both stores (call when the user taps "Got it").
 *
 * @returns {Promise<void>}
 */
export const markSwipeTutorialSeen = async (
  flagKey = LISTING_SWIPE_TUTORIAL_KEY,
) => {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(flagKey, "1");
      }
    } catch {
      // Best-effort only.
    }
    return;
  }

  try {
    await AsyncStorage.setItem(flagKey, "1");
  } catch {
    // Best-effort only.
  }

  try {
    await SecureStore.setItemAsync(
      flagKey,
      "1",
      SECURE_STORE_OPTIONS,
    );
  } catch {
    // Best-effort only.
  }
};

/**
 * Removes the flag from both stores so the tutorial shows again (login / logout).
 *
 * @returns {Promise<void>}
 */
export const clearSwipeTutorialSeen = async (flagKey) => {
  if (!flagKey) {
    await clearSwipeTutorialSeen(LISTING_SWIPE_TUTORIAL_KEY);
    await clearSwipeTutorialSeen(CATEGORY_SWIPE_TUTORIAL_KEY);
    return;
  }

  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem(flagKey);
      }
    } catch {
      // Best-effort only.
    }
    return;
  }

  try {
    await AsyncStorage.removeItem(flagKey);
  } catch {
    // Best-effort only.
  }

  try {
    await SecureStore.deleteItemAsync(
      flagKey,
      SECURE_STORE_OPTIONS,
    );
  } catch {
    // Best-effort only.
  }
};

/**
 * Drops guest wallet and unlock ids (call when a real session starts).
 *
 * @returns {Promise<void>}
 */
export const clearGuestSession = async () => {
  await clearGuestCredits();
  await clearGuestUnlockedIds();
};
