import prisma from "../../../config/db.js";
import { ResponseStore } from "../../../utils/responseStore.js";
import { uploadBodyguardPhoto as uploadPhotoToS3 } from "../../../utils/s3/s3.upload.bodyguard.js";
import {
  getCitiesForBodyguardSubCategory,
  getBodyguardUnlockStatusForClient,
  getCitiesForSecurityGuardSubCategory,
  getLockedProfilesBrowsePage,
  getUnlockedBodyguardProfileForClient,
  getGuestProfileById,
  getAdminBodyguards,
  getBodyguardFilterOptions,
  getUnlockedProfilesForClient,
  listAllGuestBodyguards,
  updateAdminBodyguardProfile,
  createAdminBodyguardProfile,
  deleteAdminBodyguardProfile,
  setAdminBodyguardPhoto,
  clearAdminBodyguardPhoto,
  listFeaturedGuestProfiles,
  listGuestProfiles,
  parseCityLookupProduct,
  parseUnlockedProfileEntityType,
  unlockProfileForClient,
} from "./bodyguard.service.js";

/**
 * GET /guest-bodyguards?category=&sub_category=&type=
 * All active dummy guest bodyguards. Filters are optional.
 */
export const getAllGuestBodyguards = async (req, res, next) => {
  try {
    const payload = await listAllGuestBodyguards({
      category: req.query.category,
      sub_category: req.query.sub_category,
      type: req.query.type,
    });
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getGuestProfiles = async (req, res, next) => {
  try {
    const payload = await listGuestProfiles({
      category: req.query.category,
      sub_category: req.query.sub_category,
      page: req.query.page,
    });
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getGuestProfile = async (req, res, next) => {
  try {
    const payload = await getGuestProfileById(req.params.id);
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

/** GET /featured-profiles — public dummy teaser (no auth). */
export const getFeaturedGuestProfiles = async (req, res, next) => {
  try {
    const payload = await listFeaturedGuestProfiles();
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getLockedProfiles = async (req, res, next) => {
  try {
    const { city, category, page, sub_category } = req.query;
    const clientId = req.user?.entity_id ?? null;
    const payload = await getLockedProfilesBrowsePage(
      city,
      category,
      page,
      clientId,
      sub_category,
    );
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /bodyguards/cities?product=bodyguard|security_guard&sub_category=armed|unarmed&category=event|permanent
 *
 * Returns only the cities that actually have profiles for the sub-category
 * and category. `product` defaults to `bodyguard`; omit `sub_category` / `category`
 * for all. `category` applies to bodyguards only (security guards have none).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>} `{ product, sub_category, cities: string[] }`
 */
export const getAvailableCities = async (req, res, next) => {
  try {
    const product = parseCityLookupProduct(req.query.product);
    const { sub_category, category } = req.query;

    const cities =
      product === "security_guard"
        ? await getCitiesForSecurityGuardSubCategory(sub_category)
        : await getCitiesForBodyguardSubCategory(sub_category, category);

    return ResponseStore.ok(res, {
      product,
      sub_category: sub_category ?? null,
      category: category ?? null,
      cities,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /bodyguards/admin/filters?catalog=guest|real
 * Distinct city, type, category, and sub-category values.
 * `guest` reads dummy guest_bodyguards; `real` (default) reads live bodyguards.
 */
export const getAdminBodyguardFilters = async (req, res, next) => {
  try {
    const payload = await getBodyguardFilterOptions(req.query.catalog);
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /bodyguards/admin/bodyguards?q=&name=&id=&city=&type=&category=&sub_category=&page=
 * Every bodyguard, full details, whether the profile is locked or not.
 * `q` matches name, codename, or id. `name` and `id` search those fields.
 * `city`, `type`, `category`, and `sub_category` filter to stored values. 20 per page.
 */
export const getAdminBodyguardsList = async (req, res, next) => {
  try {
    const payload = await getAdminBodyguards({
      q: req.query.q,
      name: req.query.name,
      id: req.query.id,
      city: req.query.city,
      type: req.query.type,
      category: req.query.category,
      sub_category: req.query.sub_category,
      page: req.query.page,
    });
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /bodyguards/admin/:catalog/:id
 * Admin-only partial update. `catalog` is `real` (bodyguards) or `dummy` (guest_bodyguards).
 */
/**
 * POST /bodyguards/admin/:catalog
 * Admin-only create. `catalog` is `real` or `dummy`.
 */
export const createAdminProfile = async (req, res, next) => {
  try {
    const payload = await createAdminBodyguardProfile(req.params.catalog, req.body);
    return ResponseStore.created(res, payload);
  } catch (error) {
    next(error);
  }
};

export const uploadAdminBodyguardPhoto = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return ResponseStore.badRequest(res, { message: "No file uploaded" });
    }
    if (!file.mimetype?.startsWith("image/")) {
      return ResponseStore.badRequest(res, { message: "File must be an image" });
    }

    const payload = await setAdminBodyguardPhoto(
      req.params.catalog,
      req.params.id,
      req.params.folder,
      file.buffer,
      req.query.slot,
      req.query.category,
    );
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const deleteAdminBodyguardPhoto = async (req, res, next) => {
  try {
    const payload = await clearAdminBodyguardPhoto(
      req.params.catalog,
      req.params.id,
      req.params.folder,
      req.query.slot,
      req.query.key,
    );
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /bodyguards/admin/:catalog/:id
 * Admin-only. `catalog` is `real` or `dummy`.
 */
export const deleteAdminProfile = async (req, res, next) => {
  try {
    const payload = await deleteAdminBodyguardProfile(req.params.catalog, req.params.id);
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const updateAdminProfile = async (req, res, next) => {
  try {
    const payload = await updateAdminBodyguardProfile(
      req.params.catalog,
      req.params.id,
      req.body,
    );
    return ResponseStore.ok(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getUnlockedProfiles = async (req, res, next) => {
  try {
    const clientId = req.user.entity_id;
    if (!clientId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const entityType = parseUnlockedProfileEntityType(req.query.entity_type);
    const profiles = await getUnlockedProfilesForClient(clientId, entityType);
    res.status(200).json(profiles);
  } catch (error) {
    next(error);
  }
};

export const getBodyguardUnlockStatus = async (req, res, next) => {
  try {
    const clientId = req.user.entity_id;
    const { bodyguardId } = req.params;

    if (!clientId) {
      return ResponseStore.unauthorized(res);
    }

    const status = await getBodyguardUnlockStatusForClient(
      clientId,
      bodyguardId,
    );

    return ResponseStore.ok(res, status);
  } catch (error) {
    next(error);
  }
};

export const getUnlockedBodyguardProfile = async (req, res, next) => {
  try {
    const clientId = req.user.entity_id;
    const { bodyguardId } = req.params;

    if (!clientId) {
      return ResponseStore.unauthorized(res);
    }

    const profile = await getUnlockedBodyguardProfileForClient(
      clientId,
      bodyguardId,
    );

    return ResponseStore.ok(res, { profile });
  } catch (error) {
    next(error);
  }
};

export const uploadBodyguardPhoto = async (req, res) => {
  try {
    const { id } = req.params;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    if (!file.mimetype.startsWith("image/")) {
      return res.status(400).json({ error: "File must be an image" });
    }

    // Only the blurred teaser lives in S3; the full photo is a Firebase URL (`photo_url`).
    const { blurredKey } = await uploadPhotoToS3(id, file.buffer);

    await prisma.bodyguard.update({
      where: { id },
      data: { photo_blurred_key: blurredKey },
    });

    return res.json({
      success: true,
      photo_blurred_key: blurredKey,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Upload failed" });
  }
};

export const unlockProfile = async (req, res, next) => {
  try {
    const clientId = req.user.entity_id;
    const { bodyguardId } = req.params;

    if (!clientId) {
      return ResponseStore.unauthorized(res);
    }

    const result = await unlockProfileForClient(clientId, bodyguardId);

    return ResponseStore.ok(res, {
      profile: result.profile,
      credit: result.credit,
      already_unlocked: result.already_unlocked,
      ...(result.unlock_expiry_hours
        ? { unlock_expiry_hours: result.unlock_expiry_hours }
        : {}),
    });
  } catch (error) {
    next(error);
  }
};
