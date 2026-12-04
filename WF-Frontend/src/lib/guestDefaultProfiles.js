/**
 * Guest browse loads profiles from GET /bodyguards/guest-profiles.
 * Categories and sub-categories come from the normal catalog APIs.
 *
 * @typedef {import("../api/profile.api").UnlockedProfile} UnlockedProfile
 * @typedef {import("../api/profile.api").LockedProfile} LockedProfile
 */

import { getGuestProfiles } from "../api/guest.api";

const GUEST_PAGE_SIZE = 3;
const GUEST_LOAD_MORE_CREDIT = 1;
/** Paid / free guest profiles cost this many credits. In-house stays free. */
export const GUEST_UNLOCK_CREDIT = 2;

/**
 * In-house guest profiles are unlocked for every guest, on every device.
 *
 * @param {string|{ id?: string; type?: string; locked?: boolean }|null|undefined} profileOrId
 * @returns {boolean}
 */
export function isAlwaysUnlockedGuestProfile(profileOrId) {
  const type =
    typeof profileOrId === "object" ? profileOrId?.type : undefined;
  const locked =
    typeof profileOrId === "object" ? profileOrId?.locked : undefined;

  return type === "in_house" || locked === false;
}

/**
 * Full dummy profile after a guest spend. Uses the listing/API row — no local catalog.
 *
 * @param {{ id?: string; category?: string; credit?: number; type?: string; sub_category?: string } & Record<string, unknown>} [listing]
 * @returns {UnlockedProfile}
 */
export function getGuestDefaultProfile(listing = {}) {
  const id =
    typeof listing.id === "string" && listing.id.trim()
      ? listing.id.trim()
      : "guest-default";

  return {
    ...listing,
    id,
    name: typeof listing.name === "string" && listing.name.trim()
      ? listing.name
      : "Sample bodyguard",
    gender: listing.gender ?? null,
    physique: listing.physique ?? null,
    experience: listing.experience ?? null,
    army_regime: listing.army_regime ?? null,
    skills: Array.isArray(listing.skills) ? listing.skills : [],
    category: listing.category === "permanent" ? "permanent" : "event",
    type: listing.type ?? "paid",
    locked: false,
    credit:
      listing.type === "in_house"
        ? 0
        : Number.isFinite(Number(listing.credit))
          ? Number(listing.credit)
          : GUEST_UNLOCK_CREDIT,
    photo_url: listing.photo_url ?? null,
    photo_blurred_key: listing.photo_blurred_key ?? null,
    images: Array.isArray(listing.images) ? listing.images : [],
    resume_url: listing.resume_url ?? null,
    sub_category: listing.sub_category ?? null,
    languages: listing.languages ?? null,
    expertise: listing.expertise ?? null,
    phone: listing.phone ?? null,
    price: listing.price ?? null,
    kyc: listing.kyc ?? null,
    preferred_job_locations: listing.preferred_job_locations ?? null,
    status: listing.status ?? "idle",
  };
}

/**
 * @param {string[]} ids
 * @returns {Record<string, UnlockedProfile>}
 */
export function mapGuestDefaultProfiles(ids) {
  /** @type {Record<string, UnlockedProfile>} */
  const map = {};
  for (const id of ids) {
    if (typeof id === "string" && id.trim()) {
      map[id] = getGuestDefaultProfile({ id });
    }
  }
  return map;
}

/**
 * Guest browse — profiles only. Category / sub-category come from the catalog.
 *
 * @param {object} params
 * @param {"event"|"permanent"} params.category
 * @param {string} [params.sub_category]
 * @param {number} [params.page=1]
 */
export async function listGuestLockedProfiles({
  category,
  sub_category,
  page = 1,
}) {
  const data = await getGuestProfiles({ category, sub_category, page });

  return {
    profiles: data.profiles,
    hasMore: data.hasMore,
    page: data.page,
    pageSize: data.pageSize || GUEST_PAGE_SIZE,
    loadMoreCredit: data.hasMore
      ? data.loadMoreCredit || GUEST_LOAD_MORE_CREDIT
      : 0,
  };
}
