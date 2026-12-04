import api from "./axios";

/**
 * GET /bodyguards/featured-profiles — public home teaser (all dummy profile photos).
 *
 * @returns {Promise<import("./profile.api").LockedProfile[]>}
 */
export async function getFeaturedGuestProfiles() {
  const response = await api.get("/bodyguards/featured-profiles");
  const data = response.data;
  return Array.isArray(data?.profiles) ? data.profiles : [];
}

/**
 * GET /bodyguards/guest-profiles — public guest catalog (DB, Redis category cache).
 *
 * @param {object} params
 * @param {"event"|"permanent"} params.category
 * @param {string} [params.sub_category]
 * @param {number} [params.page=1]
 * @returns {Promise<{
 *   profiles: import("./profile.api").LockedProfile[];
 *   hasMore: boolean;
 *   page: number;
 *   pageSize: number;
 *   loadMoreCredit: number;
 * }>}
 */
export async function getGuestProfiles({ category, sub_category, page = 1 }) {
  const response = await api.get("/bodyguards/guest-profiles", {
    params: {
      category,
      page,
      ...(sub_category ? { sub_category } : {}),
    },
  });

  const data = response.data;
  const profiles = Array.isArray(data?.profiles) ? data.profiles : [];

  return {
    profiles,
    hasMore: Boolean(data?.hasMore),
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || 3,
    loadMoreCredit: Number(data?.loadMoreCredit) || 0,
  };
}

/**
 * GET /bodyguards/guest-profiles/:id — full dummy guest profile.
 *
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export async function getGuestProfileById(id) {
  const response = await api.get(`/bodyguards/guest-profiles/${id}`);
  const data = response.data;
  if (data?.profile && typeof data.profile === "object") return data.profile;
  if (data && typeof data === "object" && data.id) return data;
  return null;
}

/**
 * GET /bodyguards/guest-bodyguards — all active dummy guests.
 * Category, sub-category, and type are optional.
 *
 * @param {{ category?: string, sub_category?: string, type?: string }} [params]
 * @returns {Promise<{
 *   profiles: import("./profile.api").LockedProfile[];
 *   total: number;
 *   category: string|null;
 *   sub_category: string|null;
 *   type: string|null;
 * }>}
 */
export async function getAllGuestBodyguards({
  category,
  sub_category,
  type,
} = {}) {
  const response = await api.get("/bodyguards/guest-bodyguards", {
    params: {
      ...(category ? { category } : {}),
      ...(sub_category ? { sub_category } : {}),
      ...(type ? { type } : {}),
    },
  });

  const data = response.data;
  const profiles = Array.isArray(data?.profiles) ? data.profiles : [];

  return {
    profiles,
    total: Number(data?.total) || profiles.length,
    category: data?.category ?? null,
    sub_category: data?.sub_category ?? null,
    type: data?.type ?? null,
  };
}
