/**
 * @param {{ locked?: boolean }|null|undefined} profile
 * @returns {boolean}
 */
export function requiresCreditUnlock(profile) {
  return profile?.locked !== false;
}

/**
 * @param {{ id?: string; locked?: boolean }|null|undefined} profile
 * @param {Record<string, unknown>} unlockedById
 * @returns {boolean}
 */
export function isBodyguardUnlockedForClient(profile, unlockedById) {
  if (!profile?.id) return false;
  if (profile.locked === false) return true;
  return Boolean(unlockedById[profile.id]);
}

/**
 * Full profile payload for unlocked UI (listing card or detail).
 *
 * @template {Record<string, unknown>} T
 * @param {T|null|undefined} profile
 * @param {Record<string, T>} unlockedById
 * @returns {T|null}
 */
export function resolveUnlockedBodyguardProfile(profile, unlockedById) {
  if (!profile?.id) return null;
  if (unlockedById[profile.id]) return unlockedById[profile.id];
  if (profile.locked === false) return profile;
  return null;
}
