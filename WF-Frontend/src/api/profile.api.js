/**
 * Shared profile API — bodyguard, security guard, and other unlockable listings
 * use the same unlock + unlocked-profile endpoints until service-specific APIs exist.
 */
export {
  getLockedProfiles,
  getUnlockedProfiles,
  getBodyguardUnlockStatus as getUnlockStatus,
  getUnlockedBodyguardProfile as getUnlockedProfile,
  unlockBodyguardProfile as unlockProfile,
} from "./bodyguard.api";

/**
 * @typedef {import("./bodyguard.api").LockedBodyguardProfile} LockedProfile
 * @typedef {import("./bodyguard.api").UnlockedBodyguardProfile} UnlockedProfile
 * @typedef {import("./bodyguard.api").BodyguardCategory} ProfileCategory
 */
