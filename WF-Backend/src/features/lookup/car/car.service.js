import crypto from "node:crypto";
import { CarDao } from "../../../dao/CarDAO.js";
import { AppError, ErrorCodes } from "../../../utils/AppError.js";
import { gstWriteFromBody, withApiGst } from "../../../utils/gst.js";
import { resolveSignedUrl } from "../../../utils/s3/s3.js";
import { deleteBodyguardPhotoObject, uploadCarPhoto } from "../../../utils/s3/s3.upload.bodyguard.js";

const carDao = new CarDao();

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function imageKeys(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim());
}

/**
 * @param {object} row
 * @param {{ photoUrl: string|null, images: string[] }} media
 */
function toPublicCar(row, media) {
  const gst = withApiGst(row);
  return {
    id: row.id,
    car_name: row.car_name,
    car_model: row.car_model,
    brand_name: row.brand_name,
    year_of_manufacture: row.year_of_manufacture,
    seating_capacity: row.seating_capacity,
    category: row.category,
    sub_category: row.sub_category,
    selling_price: row.selling_price,
    pricing: row.pricing ?? null,
    extra_hour_price: row.extra_hour_price,
    extra_km_price: row.extra_km_price,
    outstation_per_km: row.outstation_per_km,
    outstation_min_km_per_day: row.outstation_min_km_per_day,
    city: row.city,
    state: row.state,
    vendor_name: row.vendor_name,
    photo_url: media.photoUrl,
    images: media.images,
    cgst: gst.cgst,
    sgst: gst.sgst,
    igst: gst.igst,
    gst: gst.gst,
  };
}

/**
 * @param {object} row
 * @param {boolean} includeGallery
 */
async function withSignedMedia(row, includeGallery) {
  const photoUrl = await resolveSignedUrl(row.photo_key);
  const images = includeGallery
    ? (
        await Promise.all(imageKeys(row.images_key).map((key) => resolveSignedUrl(key)))
      ).filter((url) => typeof url === "string")
    : [];

  return toPublicCar(row, { photoUrl, images });
}

/**
 * @param {string} category
 * @param {string} subCategory
 */
function requireCatalogPair(category, subCategory) {
  if (!category || !subCategory) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "category and sub_category are required",
    );
  }
}

/**
 * @param {{ category: string, sub_category: string, city: string, page?: number }} query
 */
export async function listCars(query) {
  requireCatalogPair(query.category, query.sub_category);
  const data = await carDao.listApproved({
    category: query.category,
    sub_category: query.sub_category,
    city: query.city,
    page: query.page ?? 1,
  });
  const cars = await Promise.all(data.rows.map((row) => withSignedMedia(row, false)));
  const pageCount = Math.max(1, Math.ceil(data.total / data.pageSize) || 1);

  return {
    cars,
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
    pageCount,
    hasMore: data.page * data.pageSize < data.total,
    city: query.city,
  };
}

/**
 * Cities with at least one approved real car. Same shape as bodyguard cities.
 *
 * @param {{ category?: string, sub_category?: string }} query
 * @returns {Promise<{ product: "car", category: string|null, sub_category: string|null, cities: string[] }>}
 */
export async function getCarCities(query = {}) {
  const category = query.category || undefined;
  const subCategory = query.sub_category || undefined;
  const cities = await carDao.getCities(category, subCategory);
  return {
    product: "car",
    category: category ?? null,
    sub_category: subCategory ?? null,
    cities,
  };
}

/**
 * @param {{ category: string, sub_category: string, id: string }} query
 */
export async function getCar(query) {
  requireCatalogPair(query.category, query.sub_category);
  if (!query.id) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }
  const row =
    (await carDao.findApprovedById(query.id, query.category, query.sub_category)) ||
    (await carDao.findGuestById(query.id, query.category, query.sub_category));
  if (!row) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Car not found");
  }
  return { car: await withSignedMedia(row, true) };
}

/**
 * Public guest catalog. Approved cars with Identifier dummy, any city.
 *
 * @param {{ category: string, sub_category: string, page?: number }} query
 */
export async function listGuestCars(query) {
  requireCatalogPair(query.category, query.sub_category);
  const data = await carDao.listGuest({
    category: query.category,
    sub_category: query.sub_category,
    page: query.page ?? 1,
  });
  const cars = await Promise.all(data.rows.map((row) => withSignedMedia(row, false)));
  const pageCount = Math.max(1, Math.ceil(data.total / data.pageSize) || 1);

  return {
    cars,
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
    pageCount,
    hasMore: data.page * data.pageSize < data.total,
  };
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function readPage(value) {
  const page = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

/**
 * Cities, categories, and sub-categories for the admin car filters.
 * `dummy` reads Identifier dummy; anything else reads real cars.
 *
 * @param {unknown} [catalog]
 * @returns {Promise<{ catalog: "real"|"dummy", cities: string[], types: string[], categories: string[], sub_categories: string[], vendors: string[] }>}
 */
export async function getCarFilterOptions(catalog) {
  const raw = Array.isArray(catalog) ? catalog[0] : catalog;
  const identifier =
    typeof raw === "string" && raw.trim().toLowerCase() === "dummy" ? "dummy" : "real";
  const options = await carDao.getFilterOptions(identifier);
  return { catalog: identifier, ...options };
}

/**
 * Admin directory. Every car, any status. 20 per page.
 *
 * @param {{ q?: string, name?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, page?: number }} filters
 */
export async function listAdminCars(filters = {}) {
  const pageSize = 20;
  const requestedPage = readPage(filters.page);
  const search = {
    q: filters.q,
    name: filters.name,
    id: filters.id,
    city: filters.city,
    category: filters.category,
    sub_category: filters.sub_category,
    vendor_name: filters.vendor_name,
    page: requestedPage,
    pageSize,
  };
  const { rows, total } = await carDao.listForAdmin(search);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const cars =
    page === requestedPage
      ? rows
      : (await carDao.listForAdmin({ ...search, page })).rows;

  return { cars: cars.map(withApiGst), page, pageSize, total, pageCount };
}

/**
 * Dummy car directory. Only rows with `Identifier = dummy`. 20 per page.
 *
 * @param {{ q?: string, name?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, page?: number }} filters
 */
export async function listDummyCars(filters = {}) {
  const pageSize = 20;
  const requestedPage = readPage(filters.page);
  const search = {
    q: filters.q,
    name: filters.name,
    id: filters.id,
    city: filters.city,
    category: filters.category,
    sub_category: filters.sub_category,
    vendor_name: filters.vendor_name,
    page: requestedPage,
    pageSize,
  };
  const { rows, total } = await carDao.listDummy(search);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const cars =
    page === requestedPage
      ? rows
      : (await carDao.listDummy({ ...search, page })).rows;

  return { cars: cars.map(withApiGst), page, pageSize, total, pageCount };
}

/**
 * @param {object} row
 */
function toAdminCar(row) {
  const label = row.car_name?.trim() || "Car";
  return withApiGst({
    ...row,
    name: label,
    codename: label,
    photo_url: row.photo_key ?? null,
    images: imageKeys(row.images_key).map((key) => ({ key, category: "Photo" })),
    entity_type: "car",
  });
}

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string|null}
 */
function readText(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/**
 * @param {unknown} value
 * @returns {number|null}
 */
function readWhole(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) return null;
  return number;
}

/**
 * Client package map. Keys are "<hours>hr_<km>km", values are whole rupees.
 *
 * @param {unknown} value
 * @returns {Record<string, number>|null}
 */
function readPricing(value) {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "pricing must be an object");
  }
  /** @type {Record<string, number>} */
  const pricing = {};
  for (const [key, amount] of Object.entries(value)) {
    if (!/^\d+hr_\d+km$/.test(key)) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "Each package key must look like 4hr_40km",
      );
    }
    const price = readWhole(amount);
    if (price == null) {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `Price for ${key} must be a whole number`);
    }
    pricing[key] = price;
  }
  return Object.keys(pricing).length > 0 ? pricing : null;
}

/**
 * @param {unknown} body
 * @param {"real"|"dummy"} identifier
 */
function readCarWrite(body, identifier) {
  const source = body && typeof body === "object" ? body : {};
  const status = source.status;
  return {
    car_name: readText(source.car_name ?? source.name, 150),
    car_model: readText(source.car_model, 150),
    brand_name: readText(source.brand_name, 100),
    year_of_manufacture: readWhole(source.year_of_manufacture),
    seating_capacity: readWhole(source.seating_capacity),
    category: readText(source.category, 80),
    sub_category: readText(source.sub_category, 80),
    selling_price: readWhole(source.selling_price),
    pricing: readPricing(source.pricing),
    city: readText(source.city, 100),
    state: readText(source.state, 100),
    vendor_name: readText(source.vendor_name, 170),
    vendor_phone: readText(source.vendor_phone, 40),
    status:
      status === "approved" || status === "rejected" || status === "pending"
        ? status
        : "approved",
    Identifier: identifier,
  };
}

/**
 * @param {unknown} catalog
 * @returns {"real"|"dummy"}
 */
function readCarCatalog(catalog) {
  const raw = Array.isArray(catalog) ? catalog[0] : catalog;
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (value !== "real" && value !== "dummy") {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "catalog must be real or dummy");
  }
  return value;
}

/**
 * POST /cars/admin/:catalog — create one real or dummy car.
 *
 * @param {unknown} catalog
 * @param {unknown} body
 */
export async function createAdminCar(catalog, body) {
  const identifier = readCarCatalog(catalog);
  const data = readCarWrite(body, identifier);
  if (!data.car_name) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "name is required");
  }
  if (!data.category) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "category is required");
  }
  Object.assign(data, gstWriteFromBody(body, { required: true }));
  const created = await carDao.create({
    id: crypto.randomUUID(),
    ...data,
  });
  return { catalog: identifier, car: toAdminCar(created) };
}

/**
 * PATCH /cars/admin/:catalog/:id — edit one car.
 *
 * @param {unknown} catalog
 * @param {string} id
 * @param {unknown} body
 */
export async function updateAdminCar(catalog, id, body) {
  const identifier = readCarCatalog(catalog);
  const existing = await carDao.findById(id);
  if (!existing || existing.Identifier !== identifier) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Car not found");
  }
  const data = readCarWrite(body, identifier);
  if (!data.car_name) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "name is required");
  }
  if (!data.category) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "category is required");
  }
  const gst = gstWriteFromBody(body);
  if (gst) Object.assign(data, gst);
  const updated = await carDao.update(id, data);
  return { catalog: identifier, car: toAdminCar(updated) };
}

/**
 * @param {unknown} catalog
 * @param {unknown} id
 */
async function findAdminCar(catalog, id) {
  const identifier = readCarCatalog(catalog);
  const carId = typeof id === "string" ? id.trim() : "";
  if (!carId || carId.includes("/") || carId.includes("..")) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }
  const existing = await carDao.findById(carId);
  if (!existing || existing.Identifier !== identifier) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Car not found");
  }
  return { identifier, carId, existing };
}

/**
 * @param {unknown} slot
 * @returns {"photo"|"gallery"}
 */
function readPhotoSlot(slot) {
  const raw = Array.isArray(slot) ? slot[0] : slot;
  return typeof raw === "string" && raw.trim().toLowerCase() === "gallery" ? "gallery" : "photo";
}

/**
 * POST /cars/admin/:catalog/:id/photos?slot=photo|gallery
 * `photo` writes `photo_key`. `gallery` appends the key to `images_key`.
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @param {Buffer} fileBuffer
 * @param {unknown} slot
 */
export async function setAdminCarPhoto(catalog, id, fileBuffer, slot) {
  const { identifier, carId, existing } = await findAdminCar(catalog, id);
  const photoSlot = readPhotoSlot(slot);
  const key = await uploadCarPhoto(carId, fileBuffer, photoSlot);

  if (photoSlot === "photo") {
    const previous = typeof existing.photo_key === "string" ? existing.photo_key.trim() : "";
    if (previous && previous !== key) await deleteBodyguardPhotoObject(previous);
    const updated = await carDao.update(carId, { photo_key: key });
    return { catalog: identifier, car: toAdminCar(updated), key };
  }

  const images = [...imageKeys(existing.images_key), key];
  const updated = await carDao.update(carId, { images_key: images });
  return { catalog: identifier, car: toAdminCar(updated), key };
}

/**
 * DELETE /cars/admin/:catalog/:id/photos?slot=photo|gallery&key=
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @param {unknown} slot
 * @param {unknown} objectKey
 */
export async function clearAdminCarPhoto(catalog, id, slot, objectKey) {
  const { identifier, carId, existing } = await findAdminCar(catalog, id);
  const photoSlot = readPhotoSlot(slot);

  if (photoSlot === "photo") {
    const previous = typeof existing.photo_key === "string" ? existing.photo_key.trim() : "";
    if (previous) await deleteBodyguardPhotoObject(previous);
    const updated = await carDao.update(carId, { photo_key: null });
    return { catalog: identifier, car: toAdminCar(updated), key: null };
  }

  const key = typeof objectKey === "string" ? objectKey.trim() : "";
  const prefix = `cars/${carId}/gallery/`;
  if (!key.startsWith(prefix) || key.includes("..")) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "photo key is required");
  }
  const images = imageKeys(existing.images_key).filter((item) => item !== key);
  await deleteBodyguardPhotoObject(key);
  const updated = await carDao.update(carId, { images_key: images });
  return { catalog: identifier, car: toAdminCar(updated), key: null };
}

/**
 * DELETE /cars/admin/:catalog/:id — remove one real or dummy car and its photos.
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @returns {Promise<{ catalog: "real"|"dummy", id: string }>}
 */
export async function deleteAdminCar(catalog, id) {
  const { identifier, carId, existing } = await findAdminCar(catalog, id);
  const keys = [];
  const photoKey = typeof existing.photo_key === "string" ? existing.photo_key.trim() : "";
  if (photoKey) keys.push(photoKey);
  keys.push(...imageKeys(existing.images_key));
  await Promise.all(keys.map((key) => deleteBodyguardPhotoObject(key)));
  await carDao.delete(carId);
  return { catalog: identifier, id: carId };
}
