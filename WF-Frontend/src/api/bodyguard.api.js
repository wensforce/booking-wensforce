import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import api, { postMultipart } from "./axios";
import { buildProfilePhotoFormData } from "../lib/pickProfileImage";
import { getAccessToken, setTokens } from "../utils/storage";

/**
 * @typedef {"event"|"permanent"} BodyguardCategory
 * @typedef {"in_house"|"paid"|"free"} BodyguardType
 * @typedef {"armed"|"unarmed"} BodyguardSubCategory
 *
 * @typedef {object} LockedBodyguardProfile
 * @property {string} id
 * @property {string|null} gender
 * @property {Record<string, unknown>|null} physique
 * @property {string|null} experience
 * @property {string|null} army_regime
 * @property {string[]|null} skills
 * @property {BodyguardCategory} category
 * @property {BodyguardType} type
 * @property {boolean} locked - When false, profile is always shown unlocked (no credit spend).
 * @property {number} credit
 * @property {string|null} [photo_blurred_key] - S3 key for blurred preview (locked listing)
 * @property {string|null} [photo_url] - Locked: presigned blurred URL. Unlocked: direct Firebase URL.
 * @property {BodyguardSubCategory|null} [sub_category]
 * @property {Record<string, unknown>|null} [languages]
 * @property {string[]|null} [expertise]
 */

/**
 * GET /bodyguards/locked-profiles — browse locked bodyguard profiles by city, category, and sub-category.
 *
 * @param {object} params
 * @param {BodyguardCategory} params.category
 * @param {string} [params.city] - Omit for all locations.
 * @param {string} [params.sub_category] - e.g. armed / unarmed
 * @param {number} [params.page=1]
 * @returns {Promise<{
 *   profiles: LockedBodyguardProfile[];
 *   hasMore: boolean;
 *   page: number;
 *   pageSize: number;
 *   unlocked_pages?: number;
 *   browse_unlock_expires_at?: string|null;
 *   loadMoreCredit: number;
 *   unlock_expiry_hours?: number;
 *   credit?: { client_id: string; credits: number };
 * }>}
 */
/**
 * @typedef {LockedBodyguardProfile & {
 *   name?: string;
 *   photo_url?: string|null;
 *   images?: Array<{ category: string; url: string }>|null;
 *   resume_url?: string|null;
 *   languages?: Record<string, unknown>|null;
 *   price?: number|null;
 *   kyc?: Record<string, unknown>|null;
 *   preferred_job_locations?: unknown[]|null;
 *   status?: "idle"|"occupied"|null;
 * }} UnlockedBodyguardProfile
 */

export const getLockedProfiles = async ({
  category,
  city,
  sub_category,
  page = 1,
}) => {
  const response = await api.get("/bodyguards/locked-profiles", {
    params: {
      category,
      page,
      ...(city ? { city } : {}),
      ...(sub_category ? { sub_category } : {}),
    },
  });

  const data = response.data;

  if (Array.isArray(data)) {
    return {
      profiles: data,
      hasMore: false,
      page,
      pageSize: 3,
      loadMoreCredit: 0,
    };
  }

  const profiles = Array.isArray(data?.profiles) ? data.profiles : [];

  return {
    profiles,
    hasMore: Boolean(data?.hasMore),
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || 3,
    unlocked_pages: Math.max(1, Number(data?.unlocked_pages) || 1),
    browse_unlock_expires_at:
      typeof data?.browse_unlock_expires_at === "string"
        ? data.browse_unlock_expires_at
        : null,
    loadMoreCredit: Number.isFinite(Number(data?.loadMoreCredit))
      ? Number(data.loadMoreCredit)
      : 0,
    ...(Number(data?.unlock_expiry_hours) > 0
      ? { unlock_expiry_hours: Number(data.unlock_expiry_hours) }
      : {}),
    ...(data?.credit ? { credit: data.credit } : {}),
  };
};

/**
 * GET /bodyguards/cities — cities that actually have profiles for a sub-category.
 *
 * @param {object} [params]
 * @param {"bodyguard"|"security_guard"} [params.product="bodyguard"]
 * @param {BodyguardSubCategory|string} [params.sub_category] - Omit for all.
 * @param {BodyguardCategory} [params.category] - event / permanent; omit for all.
 * @returns {Promise<string[]>}
 */
export const getAvailableCities = async ({
  product = "bodyguard",
  sub_category,
  category,
} = {}) => {
  const response = await api.get("/bodyguards/cities", {
    params: {
      product,
      ...(sub_category ? { sub_category } : {}),
      ...(category ? { category } : {}),
    },
  });

  return Array.isArray(response.data?.cities) ? response.data.cities : [];
};

/**
 * GET /bodyguards/unlocked-profiles — full profiles the client has already unlocked.
 *
 * @param {object} [params]
 * @param {string} [params.entity_type] - Prisma `EntityType` (defaults to bodyguard on the server).
 * @param {BodyguardCategory} [params.category] - event / permanent; sent along when provided.
 * @returns {Promise<UnlockedBodyguardProfile[]>}
 */
export const getUnlockedProfiles = async ({ entity_type, category } = {}) => {
  const response = await api.get("/bodyguards/unlocked-profiles", {
    params: {
      ...(entity_type ? { entity_type } : {}),
      ...(category ? { category } : {}),
    },
  });

  const data = response.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.profiles)) return data.profiles;
  return [];
};

/**
 * GET /bodyguards/:bodyguardId/unlocked-profile — one unlocked profile with presigned photo_url.
 *
 * @param {string} bodyguardId
 * @returns {Promise<{ success: boolean; message: string; profile: UnlockedBodyguardProfile }>}
 */
export const getUnlockedBodyguardProfile = async (bodyguardId) => {
  const response = await api.get(
    `/bodyguards/${bodyguardId}/unlocked-profile`,
  );
  return response.data;
};

/**
 * GET /bodyguards/:bodyguardId/unlock-status — has this client unlocked the profile?
 *
 * @param {string} bodyguardId
 * @returns {Promise<{ unlocked: boolean; requires_unlock: boolean; type: BodyguardType|null }>}
 */
export const getBodyguardUnlockStatus = async (bodyguardId) => {
  const response = await api.get(`/bodyguards/${bodyguardId}/unlock-status`);
  const data = response.data?.data ?? response.data;
  return {
    unlocked: Boolean(data?.unlocked),
    requires_unlock: Boolean(data?.requires_unlock),
    type: data?.type ?? null,
  };
};

/**
 * POST /bodyguards/:bodyguardId/unlock — spend credits to reveal a profile.
 *
 * @param {string} bodyguardId
 * @returns {Promise<{ success: boolean; message: string; profile: UnlockedBodyguardProfile|null; credit: { client_id: string; credits: number }; already_unlocked: boolean; unlock_expiry_hours?: number }>}
 */
export const unlockBodyguardProfile = async (bodyguardId) => {
  const response = await api.post(`/bodyguards/${bodyguardId}/unlock`);
  return response.data;
};

/**
 * GET /bodyguards/admin/filters?catalog=guest|real
 * Distinct cities, types, categories, and sub-categories.
 * `guest` uses dummy guest_bodyguards; `real` uses live bodyguards.
 *
 * @param {{ catalog?: "guest"|"real" }} [params]
 * @returns {Promise<{ cities: string[], types: string[], categories: string[], sub_categories: string[] }>}
 */
export const getAdminBodyguardFilters = async ({ catalog = "real" } = {}) => {
  const response = await api.get("/bodyguards/admin/filters", {
    params: { catalog },
  });
  const data = response.data ?? {};
  const asStrings = (value) =>
    Array.isArray(value)
      ? value.filter((item) => typeof item === "string" && item.trim())
      : [];
  return {
    cities: asStrings(data.cities),
    types: asStrings(data.types),
    categories: asStrings(data.categories),
    sub_categories: asStrings(data.sub_categories),
  };
};

/**
 * GET /bodyguards/admin/bodyguards — every bodyguard, full fields, locked or not.
 * Admin client token required. `q` matches name, codename, or id.
 * `city`, `type`, `category`, and `sub_category` must be values from the filters endpoint.
 *
 * @param {{ q?: string, name?: string, id?: string, city?: string, type?: string, category?: string, sub_category?: string, page?: number }} [params]
 * @returns {Promise<{ bodyguards: UnlockedBodyguardProfile[], page: number, pageSize: number, total: number, pageCount: number }>}
 */
export const getAdminBodyguards = async ({
  q,
  name,
  id,
  city,
  type,
  category,
  sub_category,
  page = 1,
} = {}) => {
  const response = await api.get("/bodyguards/admin/bodyguards", {
    params: {
      page,
      ...(q ? { q } : {}),
      ...(name ? { name } : {}),
      ...(id ? { id } : {}),
      ...(city ? { city } : {}),
      ...(type ? { type } : {}),
      ...(category ? { category } : {}),
      ...(sub_category ? { sub_category } : {}),
    },
  });
  const data = response.data;
  const bodyguards = Array.isArray(data?.bodyguards) ? data.bodyguards : [];
  return {
    ...data,
    bodyguards,
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || 20,
    total: Number(data?.total) || bodyguards.length,
    pageCount: Math.max(1, Number(data?.pageCount) || 1),
  };
};

/**
 * PATCH /bodyguards/admin/:catalog/:id
 * Admin client token required. `real` updates a live bodyguard; `dummy` updates a guest profile.
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @param {object} body
 * @returns {Promise<{ catalog: "real"|"dummy", profile: UnlockedBodyguardProfile }>}
 */
/**
 * POST /bodyguards/admin/:catalog
 * Admin client token required. Creates one real or dummy profile.
 *
 * @param {"real"|"dummy"} catalog
 * @param {object} body
 * @returns {Promise<{ catalog: "real"|"dummy", profile: UnlockedBodyguardProfile }>}
 */
export const createAdminBodyguardProfile = async (catalog, body) => {
  const response = await api.post(`/bodyguards/admin/${catalog}`, body);
  const data = response.data ?? {};
  return {
    catalog: data.catalog === "dummy" ? "dummy" : "real",
    profile: data.profile ?? null,
  };
};

/**
 * @param {unknown} data
 * @returns {{ catalog: "real"|"dummy", profile: UnlockedBodyguardProfile|null }}
 */
function adminProfileResult(data) {
  const body = data && typeof data === "object" ? data : {};
  return {
    catalog: body.catalog === "dummy" ? "dummy" : "real",
    profile: body.profile ?? null,
  };
}

/**
 * @param {"real"|"dummy"|"assets"} catalog
 * @param {string} id
 * @param {"unblurred"|"blurred"|"assets"} folder
 * @param {"image"|"wide"} [slot]
 * @param {{ category?: string, key?: string }} [extra]
 */
function adminPhotoPath(catalog, id, folder, slot, extra) {
  const params = new URLSearchParams();
  if (slot === "wide") params.set("slot", "wide");
  if (extra?.category) params.set("category", extra.category);
  if (extra?.key) params.set("key", extra.key);
  const query = params.toString();
  const path = `/bodyguards/admin/${catalog}/${encodeURIComponent(id)}/photos/${folder}`;
  return query ? `${path}?${query}` : path;
}

/**
 * POST /bodyguards/admin/:catalog/:id/photos/:folder
 * `folder` is `unblurred`, `blurred`, or `assets`.
 *
 * @param {"real"|"dummy"|"assets"} catalog
 * @param {string} id
 * @param {"unblurred"|"blurred"|"assets"} folder
 * @param {import("../lib/pickProfileImage").PickedProfileImage} picked
 * @param {"image"|"wide"} [slot]
 * @param {string} [category]
 */
export const uploadAdminBodyguardPhoto = async (catalog, id, folder, picked, slot, category) => {
  const path = adminPhotoPath(catalog, id, folder, slot, category ? { category } : undefined);

  if (Platform.OS === "web") {
    const formData = await buildProfilePhotoFormData(picked);
    const data = await postMultipart(path, formData, { timeout: 60000 });
    const body = data && typeof data === "object" ? data : {};
    return {
      ...adminProfileResult(body),
      key: typeof body.key === "string" ? body.key : null,
    };
  }

  const token = await getAccessToken();
  const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!baseURL) throw new Error("EXPO_PUBLIC_API_BASE_URL is not configured.");

  const result = await FileSystem.uploadAsync(`${baseURL}${path}`, picked.uri, {
    httpMethod: "POST",
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: "photo",
    mimeType: picked.mimeType || "image/jpeg",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const rotatedHeader =
    result.headers?.["x-new-access-token"] ?? result.headers?.["X-New-Access-Token"];
  if (typeof rotatedHeader === "string" && rotatedHeader.trim()) {
    await setTokens(rotatedHeader.trim());
  }

  /** @type {Record<string, unknown>} */
  let data = {};
  try {
    data = JSON.parse(result.body);
  } catch {
    throw new Error("Invalid server response while uploading photo.");
  }

  if (result.status < 200 || result.status >= 300) {
    const message =
      typeof data.message === "string" && data.message.trim()
        ? data.message.trim()
        : "Could not upload photo.";
    throw new Error(message);
  }

  return { ...adminProfileResult(data), key: typeof data.key === "string" ? data.key : null };
};

/**
 * DELETE /bodyguards/admin/:catalog/:id/photos/:folder
 *
 * @param {"real"|"dummy"|"assets"} catalog
 * @param {string} id
 * @param {"unblurred"|"blurred"|"assets"} folder
 * @param {"image"|"wide"} [slot]
 * @param {string} [objectKey]
 */
export const deleteAdminBodyguardPhoto = async (catalog, id, folder, slot, objectKey) => {
  const response = await api.delete(
    adminPhotoPath(catalog, id, folder, slot, objectKey ? { key: objectKey } : undefined),
  );
  return adminProfileResult(response.data ?? {});
};

/**
 * DELETE /bodyguards/admin/:catalog/:id
 * Admin client token required. Removes one real or dummy profile.
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @returns {Promise<{ catalog: "real"|"dummy", id: string }>}
 */
export const deleteAdminBodyguardProfile = async (catalog, id) => {
  const response = await api.delete(
    `/bodyguards/admin/${catalog}/${encodeURIComponent(id)}`,
  );
  const data = response.data ?? {};
  return {
    catalog: data.catalog === "dummy" ? "dummy" : "real",
    id: typeof data.id === "string" ? data.id : id,
  };
};

export const updateAdminBodyguardProfile = async (catalog, id, body) => {
  const response = await api.patch(
    `/bodyguards/admin/${catalog}/${encodeURIComponent(id)}`,
    body,
  );
  const data = response.data ?? {};
  return {
    catalog: data.catalog === "dummy" ? "dummy" : "real",
    profile: data.profile ?? null,
  };
};
