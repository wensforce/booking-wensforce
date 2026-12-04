import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import api, { postMultipart } from "./axios";
import { buildProfilePhotoFormData } from "../lib/pickProfileImage";
import { getAccessToken, setTokens } from "../utils/storage";

/**
 * @typedef {object} CarListing
 * @property {string} id
 * @property {string} car_name
 * @property {string} car_model
 * @property {string} brand_name
 * @property {number} year_of_manufacture
 * @property {number|null} seating_capacity
 * @property {string} fuel_type
 * @property {string} transmission
 * @property {string} category
 * @property {string|null} sub_category
 * @property {number|null} selling_price
 * @property {Record<string, number>|null} [pricing]
 * @property {string|null} city
 * @property {string|null} state
 * @property {string|null} vendor_name
 * @property {string|null} photo_url
 * @property {string[]} images
 */

/**
 * @param {string} value
 * @returns {string}
 */
function pathPart(value) {
  return encodeURIComponent(value.trim());
}

/**
 * GET /cars/:category/:sub_category?city= — approved cars in that catalog pair and city.
 *
 * @param {{ category: string, sub_category: string, city?: string, page?: number }} params
 * @returns {Promise<{ cars: CarListing[], total: number, page: number, pageSize: number, pageCount: number, hasMore: boolean, city: string }>}
 */
export async function getCars({ category, sub_category, city, page = 1 }) {
  const response = await api.get(
    `/cars/${pathPart(category)}/${pathPart(sub_category)}`,
    { params: { page, ...(city ? { city } : {}) } },
  );
  const data = response.data ?? {};
  return {
    cars: Array.isArray(data.cars) ? data.cars : [],
    total: Number(data.total) || 0,
    page: Number(data.page) || page,
    pageSize: Number(data.pageSize) || 10,
    pageCount: Math.max(1, Number(data.pageCount) || 1),
    hasMore: Boolean(data.hasMore),
    city: typeof data.city === "string" ? data.city : city,
  };
}

/**
 * GET /cars/guest?category=&sub_category=&page=
 * Approved dummy cars for guests. City is not sent.
 *
 * @param {{ category: string, sub_category: string, page?: number }} params
 * @returns {Promise<{ cars: CarListing[], total: number, page: number, pageSize: number, pageCount: number, hasMore: boolean }>}
 */
export async function getGuestCars({ category, sub_category, page = 1 }) {
  const response = await api.get("/cars/guest", {
    params: { category, sub_category, page },
  });
  const data = response.data ?? {};
  return {
    cars: Array.isArray(data.cars) ? data.cars : [],
    total: Number(data.total) || 0,
    page: Number(data.page) || page,
    pageSize: Number(data.pageSize) || 10,
    pageCount: Math.max(1, Number(data.pageCount) || 1),
    hasMore: Boolean(data.hasMore),
  };
}

/**
 * GET /cars/cities?category=&sub_category=
 * Cities that have approved cars. Same `{ cities: string[] }` shape as bodyguards.
 *
 * @param {{ category?: string, sub_category?: string }} [params]
 * @returns {Promise<string[]>}
 */
export async function getCarCities({ category, sub_category } = {}) {
  const response = await api.get("/cars/cities", {
    params: {
      ...(category ? { category } : {}),
      ...(sub_category ? { sub_category } : {}),
    },
  });
  return Array.isArray(response.data?.cities) ? response.data.cities : [];
}

/**
 * GET /cars/:category/:sub_category/:id — one approved car, gallery included.
 *
 * @param {string} category
 * @param {string} subCategory
 * @param {string} id
 * @returns {Promise<CarListing>}
 */
export async function getCar(category, subCategory, id) {
  const response = await api.get(
    `/cars/${pathPart(category)}/${pathPart(subCategory)}/${pathPart(id)}`,
  );
  return response.data?.car ?? null;
}

/**
 * @param {object} data
 * @param {string} key
 * @param {number} page
 */
function adminPage(data, key, page) {
  const items = Array.isArray(data?.[key]) ? data[key] : [];
  return {
    items,
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || 20,
    total: Number(data?.total) || items.length,
    pageCount: Math.max(1, Number(data?.pageCount) || 1),
  };
}

/**
 * GET /cars/admin/filters?catalog=real|dummy
 * Distinct cities, vendors, categories, and sub-categories. `types` is empty for cars.
 *
 * @param {{ catalog?: "real"|"dummy" }} [params]
 * @returns {Promise<{ cities: string[], types: string[], categories: string[], sub_categories: string[], vendors: string[] }>}
 */
export async function getAdminCarFilters({ catalog = "real" } = {}) {
  const response = await api.get("/cars/admin/filters", {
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
    vendors: asStrings(data.vendors),
  };
}

/**
 * GET /cars/admin — every car for an admin.
 *
 * @param {{ q?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, page?: number }} [params]
 */
export async function getAdminCars({
  q,
  id,
  city,
  category,
  sub_category,
  vendor_name,
  page = 1,
} = {}) {
  const response = await api.get("/cars/admin", {
    params: {
      page,
      ...(q ? { q } : {}),
      ...(id ? { id } : {}),
      ...(city ? { city } : {}),
      ...(category ? { category } : {}),
      ...(sub_category ? { sub_category } : {}),
      ...(vendor_name ? { vendor_name } : {}),
    },
  });
  return adminPage(response.data ?? {}, "cars", page);
}

/**
 * GET /cars/dummy — cars whose Identifier is dummy.
 *
 * @param {{ q?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, page?: number }} [params]
 */
export async function getDummyCars({
  q,
  id,
  city,
  category,
  sub_category,
  vendor_name,
  page = 1,
} = {}) {
  const response = await api.get("/cars/dummy", {
    params: {
      page,
      ...(q ? { q } : {}),
      ...(id ? { id } : {}),
      ...(city ? { city } : {}),
      ...(category ? { category } : {}),
      ...(sub_category ? { sub_category } : {}),
      ...(vendor_name ? { vendor_name } : {}),
    },
  });
  return adminPage(response.data ?? {}, "cars", page);
}

/**
 * @param {unknown} data
 */
function adminCarResult(data) {
  const body = data && typeof data === "object" ? data : {};
  return {
    catalog: body.catalog === "dummy" ? "dummy" : "real",
    car: body.car ?? null,
    key: typeof body.key === "string" ? body.key : null,
  };
}

/**
 * POST /cars/admin/:catalog — create one real or dummy car.
 *
 * @param {"real"|"dummy"} catalog
 * @param {object} body
 */
export async function createAdminCar(catalog, body) {
  const response = await api.post(`/cars/admin/${catalog}`, body);
  return adminCarResult(response.data);
}

/**
 * PATCH /cars/admin/:catalog/:id — edit one car.
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @param {object} body
 */
export async function updateAdminCar(catalog, id, body) {
  const response = await api.patch(
    `/cars/admin/${catalog}/${encodeURIComponent(id)}`,
    body,
  );
  return adminCarResult(response.data);
}

/**
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @param {"photo"|"gallery"} slot
 * @param {string} [objectKey]
 */
function adminCarPhotoPath(catalog, id, slot, objectKey) {
  const params = new URLSearchParams({ slot });
  if (objectKey) params.set("key", objectKey);
  return `/cars/admin/${catalog}/${encodeURIComponent(id)}/photos?${params.toString()}`;
}

/**
 * POST /cars/admin/:catalog/:id/photos
 * `photo` stores the S3 key on `photo_key`. `gallery` appends it to `images_key`.
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @param {"photo"|"gallery"} slot
 * @param {import("../lib/pickProfileImage").PickedProfileImage} picked
 */
export async function uploadAdminCarPhoto(catalog, id, slot, picked) {
  const path = adminCarPhotoPath(catalog, id, slot);

  if (Platform.OS === "web") {
    const formData = await buildProfilePhotoFormData(picked);
    return adminCarResult(await postMultipart(path, formData, { timeout: 60000 }));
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

  return adminCarResult(data);
}

/**
 * DELETE /cars/admin/:catalog/:id/photos
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @param {"photo"|"gallery"} slot
 * @param {string} [objectKey]
 */
export async function deleteAdminCarPhoto(catalog, id, slot, objectKey) {
  const response = await api.delete(adminCarPhotoPath(catalog, id, slot, objectKey));
  return adminCarResult(response.data ?? {});
}

/**
 * DELETE /cars/admin/:catalog/:id
 * Admin client token required. Removes one real or dummy car.
 *
 * @param {"real"|"dummy"} catalog
 * @param {string} id
 * @returns {Promise<{ catalog: "real"|"dummy", id: string }>}
 */
export async function deleteAdminCar(catalog, id) {
  const response = await api.delete(
    `/cars/admin/${catalog}/${encodeURIComponent(id)}`,
  );
  const data = response.data ?? {};
  return {
    catalog: data.catalog === "dummy" ? "dummy" : "real",
    id: typeof data.id === "string" ? data.id : id,
  };
}
