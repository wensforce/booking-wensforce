import {
  GUEST_UNLOCK_CREDIT,
  getGuestDefaultProfile,
  isAlwaysUnlockedGuestProfile,
} from "./guestDefaultProfiles";
import {
  addGuestUnlockedId,
  ensureGuestCredits,
  getGuestUnlockedIds,
  setGuestCredits,
} from "../utils/storage";

/** Paid unlocks a guest can store. Only the first id can be viewed. */
export const GUEST_MAX_UNLOCKS = 2;

/**
 * @param {unknown} cost
 * @returns {number}
 */
function parseSpendAmount(cost) {
  const amount = Number(cost);
  return Number.isFinite(amount) && amount > 0 ? Math.trunc(amount) : 0;
}

/**
 * The first stored guest unlock (and every in-house profile) can be opened
 * without an account. Later stored ids cannot.
 *
 * @param {string|{ id?: string; type?: string; locked?: boolean }|null|undefined} profileOrId
 * @param {string[]} unlockedIds
 * @returns {boolean}
 */
export function isGuestPreviewProfile(profileOrId, unlockedIds) {
  if (isAlwaysUnlockedGuestProfile(profileOrId)) return true;

  const id =
    typeof profileOrId === "string"
      ? profileOrId
      : typeof profileOrId?.id === "string"
        ? profileOrId.id
        : "";
  if (!id) return false;

  return Array.isArray(unlockedIds) && unlockedIds[0] === id;
}

/**
 * @param {string[]} unlockedIds
 * @returns {boolean}
 */
export function canGuestUnlockAnother(unlockedIds) {
  return !Array.isArray(unlockedIds) || unlockedIds.length < GUEST_MAX_UNLOCKS;
}

/**
 * @param {{ type?: string; locked?: boolean; credit?: number }} profile
 * @returns {number}
 */
function guestUnlockCost(profile) {
  if (isAlwaysUnlockedGuestProfile(profile)) {
    return 0;
  }

  return GUEST_UNLOCK_CREDIT;
}

/**
 * @param {unknown} cost
 * @returns {Promise<number>} remaining credits
 */
export async function deductGuestCredits(cost) {
  const current = await ensureGuestCredits();
  const spend = parseSpendAmount(cost);

  if (current < spend) {
    const error = new Error("Insufficient credits");
    error.code = "INSUFFICIENT_GUEST_CREDITS";
    throw error;
  }

  return setGuestCredits(current - spend);
}

/**
 * Spends local guest credits and records the listing id.
 * Does not call unlock APIs or persist profile payloads.
 *
 * @param {{ id?: string; credit?: number } & Record<string, unknown>} profile
 * @returns {Promise<{
 *   profile: import("../api/profile.api").UnlockedProfile;
 *   credit: { client_id: null; credits: number };
 *   already_unlocked: boolean;
 * }>}
 */
export async function unlockGuestProfile(profile) {
  if (!profile?.id) {
    throw new Error("Cannot unlock a profile without an id.");
  }

  const credits = await ensureGuestCredits();

  if (isAlwaysUnlockedGuestProfile(profile)) {
    return {
      profile: getGuestDefaultProfile(profile),
      credit: { client_id: null, credits },
      already_unlocked: true,
    };
  }

  const existing = await getGuestUnlockedIds();
  if (existing.includes(profile.id)) {
    return {
      profile: getGuestDefaultProfile(profile),
      credit: { client_id: null, credits },
      already_unlocked: true,
    };
  }

  if (!canGuestUnlockAnother(existing)) {
    const error = new Error("Sign in to unlock more profiles.");
    error.code = "GUEST_UNLOCK_LIMIT";
    throw error;
  }

  const nextCredits = await deductGuestCredits(guestUnlockCost(profile));
  await addGuestUnlockedId(profile.id);

  return {
    profile: getGuestDefaultProfile(profile),
    credit: { client_id: null, credits: nextCredits },
    already_unlocked: false,
  };
}
