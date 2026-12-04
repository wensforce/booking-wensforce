import crypto from "crypto";
import prisma from "../../../config/db.js";
import { BodyguardDAO } from "../../../dao/BodyguardDAO.js";
import { BrowsePageUnlockDAO } from "../../../dao/BrowsePageUnlockDAO.js";
import { SecurityGuardDAO } from "../../../dao/SecurityGuardDAO.js";
import { UnlockedProfileDAO } from "../../../dao/UnlockedProfileDAO.js";
import { AppError, ErrorCodes } from "../../../utils/AppError.js";
import { requireOwnerId } from "../../../utils/ownerId.js";
import { CreditDAO } from "../../credits/credit.dao.js";
import * as creditService from "../../credits/credit.service.js";
import { BROWSE_PAGINATION_CREDIT_COST } from "../../credits/credit.validation.js";
import { redis } from "../../../config/redis.js";
import {
  bodyguardPhotoObjectKey,
  deleteBodyguardPhotoObject,
  uploadBodyguardPhotoKind,
} from "../../../utils/s3/s3.upload.bodyguard.js";
import { generateCodename } from "../../../utils/codename.js";
import { gstWriteFromBody, withApiGst } from "../../../utils/gst.js";
import * as productService from "../../product/product.service.js";

const bodyguardDAO = new BodyguardDAO();
const browsePageUnlockDAO = new BrowsePageUnlockDAO();
const securityGuardDAO = new SecurityGuardDAO();
const unlockedProfileDAO = new UnlockedProfileDAO();
const creditDAO = new CreditDAO();

/**
 * @param {unknown} value
 * @returns {string}
 */
function s3Key(value) {
  if (typeof value !== "string") return "";
  const key = value.trim();
  if (!key || /^https?:\/\//i.test(key)) return "";
  return key;
}

/**
 * @typedef {{ start_range: number; end_range: number; credits: number }} CreditTier
 */

/**
 * Keep an S3 key and/or a legacy http URL. Drop empty entries.
 *
 * @param {unknown} item
 * @returns {{ category: unknown, key?: string, url?: string }|null}
 */
function normalizeProfileImage(item) {
  if (!item || typeof item !== "object") return null;

  const key = s3Key(item.key) || s3Key(item.url);
  if (!key) return null;

  return {
    category: item.category ?? null,
    key,
  };
}

/**
 * Unlock cost for a profile, from the Credit table tier containing its
 * `selling_price`. Always-unlocked profiles (`in_house` / `locked === false`)
 * and profiles without a price or matching tier cost 0.
 *
 * @param {Record<string, unknown>} profile
 * @param {CreditTier[]} tiers - Sorted by `start_range` desc.
 * @returns {number}
 */
function resolveUnlockCredit(profile, tiers) {
  if (profile.type === "in_house" || profile.locked === false) return 0;
  const price = profile.selling_price;
  if (typeof price !== "number") return 0;

  const tier = tiers.find((t) => t.start_range <= price && price <= t.end_range);
  return tier ? Math.max(0, Number(tier.credits) || 0) : 0;
}

/**
 * Unlocked profile media is an S3 key (`photo_url`, `images[].key`) or a legacy
 * http URL. Keys are returned as-is so the client signs them the same way as
 * blurred photos. `images` is normalized to `{ category, key?, url? }`.
 * Adds `price` (selling price) and `credit`; `cost_price` is never exposed.
 *
 * @param {Record<string, unknown>|null|undefined} profile
 * @param {CreditTier[]} [tiers] - Pass to avoid re-fetching tiers for batches.
 * @returns {Promise<Record<string, unknown>|null>}
 */
async function withPresignedPhotoUrl(profile, tiers) {
  if (!profile) return null;

  const creditTiers = tiers ?? (await creditDAO.listCreditTiers());
  const credit = resolveUnlockCredit(profile, creditTiers);

  const photo_url = s3Key(profile.photo_url) || null;

  const images = Array.isArray(profile.images)
    ? profile.images.flatMap((item) => {
      const media = normalizeProfileImage(item);
      return media ? [media] : [];
    })
    : [];

  // resume_url is intentionally not sent to the client.
  // `price` is the client-facing selling price; cost_price is never exposed.
  const {
    resume_url: _resumeUrl,
    cost_price: _costPrice,
    phone: _phone,
    selling_price,
    ...rest
  } = profile;

  return withApiGst({
    ...rest,
    price: typeof selling_price === "number" ? selling_price : null,
    credit,
    photo_url,
    images,
  });
}

/**
 * Locked listings expose the blurred S3 key only. The client signs it.
 *
 * Also resolves `credit` (unlock cost) from the Credit table and strips
 * `selling_price` / `cost_price` from the locked teaser.
 *
 * @param {Record<string, unknown>|null|undefined} profile
 * @param {CreditTier[]} tiers
 * @returns {Record<string, unknown>|null}
 */
function withPresignedBlurredPhotoUrl(profile, tiers) {
  if (!profile) return null;

  const credit = resolveUnlockCredit(profile, tiers);
  const { selling_price: _sellingPrice, cost_price: _costPrice, ...teaser } =
    profile;

  return {
    ...teaser,
    credit,
    photo_blurred_key: s3Key(profile.photo_blurred_key) || null,
    photo_url: null,
  };
}

/**
 * @param {Record<string, unknown>[]} profiles
 * @returns {Promise<Record<string, unknown>[]>}
 */
/**
 * Browse page mixes credit-locked rows with profiles where `locked === false`.
 *
 * @param {Record<string, unknown>[]} profiles
 * @returns {Promise<Record<string, unknown>[]>}
 */
async function hydrateBrowseProfiles(profiles) {
  const tiers = await creditDAO.listCreditTiers();

  return Promise.all(
    profiles.map((profile) =>
      profile?.locked === false
        ? withPresignedPhotoUrl(profile, tiers)
        : withPresignedBlurredPhotoUrl(profile, tiers),
    ),
  );
}

/**
 * @param {Record<string, unknown>[]} profiles
 * @returns {Promise<Record<string, unknown>[]>}
 */
async function hydrateUnlockedProfiles(profiles) {
  const tiers = await creditDAO.listCreditTiers();
  return Promise.all(
    profiles.map((profile) => withPresignedPhotoUrl(profile, tiers)),
  );
}

/**
 * @param {string} clientId
 * @param {string} bodyguardId
 * @returns {Promise<boolean>}
 */
async function clientHasUnlockedBodyguard(clientId, bodyguardId) {
  const row = await unlockedProfileDAO.findByClientAndEntity(
    clientId,
    "bodyguard",
    bodyguardId,
  );

  return Boolean(row);
}

/**
 * How long a paid profile unlock stays active. `UNLOCK_EXPIRY_HOURS` in the
 * server environment, otherwise 48.
 *
 * @returns {number}
 */
export function getUnlockExpiryHours() {
  const parsed = Number(process.env.UNLOCK_EXPIRY_HOURS);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 48;
}

/**
 * How long a paid browse page stays open for a client and sub-category.
 * `BROWSE_PAGE_UNLOCK_DAYS` in the server environment, otherwise 7.
 *
 * @returns {number}
 */
export function getBrowsePageUnlockDays() {
  const parsed = Number(process.env.BROWSE_PAGE_UNLOCK_DAYS);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 7;
}

/**
 * @param {Date} [from]
 * @returns {Date}
 */
function browseUnlockExpiresAt(from = new Date()) {
  const expires = new Date(from.getTime());
  expires.setDate(expires.getDate() + getBrowsePageUnlockDays());
  return expires;
}

/**
 * Page 1 is always open. A stored row counts only until `expires_at`.
 *
 * @param {{ unlocked_pages?: number, expires_at?: Date|null }|null|undefined} row
 * @param {Date} now
 * @returns {number}
 */
function activeUnlockedPages(row, now) {
  if (!row) return 1;
  if (row.expires_at && new Date(row.expires_at).getTime() <= now.getTime()) {
    return 1;
  }
  const pages = Number(row.unlocked_pages);
  return Number.isFinite(pages) && pages > 0 ? pages : 1;
}

/** Max locked profiles returned per browse page (one per bodyguard type). */
export const LOCKED_PROFILES_PAGE_SIZE = 3;

/** Credits charged to fetch the next page of locked profiles (pages 2+). */
export const LOAD_MORE_LOCKED_PROFILES_CREDIT = BROWSE_PAGINATION_CREDIT_COST;

/**
 * @param {string} clientId
 * @param {number} page
 * @param {string|undefined} category
 * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
 */
async function chargeBrowseLoadMoreCredit(clientId, page, category, tx) {
  /** @type {"event"|"permanent"|undefined} */
  const normalizedCategory =
    category === "event" || category === "permanent" ? category : undefined;

  const result = await creditService.spendCredits(
    clientId,
    {
      type: "browse_pagination",
      product: "bodyguard",
      page,
      ...(normalizedCategory ? { category: normalizedCategory } : {}),
    },
    tx,
  );

  return {
    client_id: result.client_id,
    credits: result.credits,
  };
}

/**
 * Browse locked profiles — page 1 is free. A later page costs 1 credit the first time,
 * then stays open for this client and sub-category until `BROWSE_PAGE_UNLOCK_DAYS`.
 *
 * @param {string|undefined} city
 * @param {string|undefined} category
 * @param {string|number|undefined} page
 * @param {string|null} clientId
 * @param {string|undefined} [sub_category]
 */
export async function getLockedProfilesBrowsePage(
  city,
  category,
  page,
  clientId,
  sub_category,
) {
  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  /** @type {{ client_id: string; credits: number }|undefined} */
  let creditWallet;
  const now = new Date();
  const subCategoryId = await productService.resolveBodyguardSubCategoryId(
    category,
    sub_category,
  );
  const storedUnlock =
    clientId && subCategoryId
      ? await browsePageUnlockDAO.findByClientAndSubCategory(
          clientId,
          subCategoryId,
        )
      : null;
  let unlockedPages = activeUnlockedPages(storedUnlock, now);
  /** @type {Date|null} */
  let unlockExpiresAt =
    storedUnlock && unlockedPages > 1 && storedUnlock.expires_at
      ? new Date(storedUnlock.expires_at)
      : null;

  if (pageNum > unlockedPages) {
    if (!clientId) {
      throw new AppError(
        401,
        ErrorCodes.UNAUTHORIZED,
        "Sign in to load more profiles",
      );
    }

    if (subCategoryId && pageNum > unlockedPages + 1) {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "Unlock the next page first",
      );
    }

    const canLoadMore = await bodyguardDAO.hasMoreLockedProfilesByLocation(
      city,
      category,
      pageNum - 1,
      sub_category,
    );

    if (!canLoadMore) {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "No more profiles to load",
      );
    }

    const nextExpiry = browseUnlockExpiresAt(now);
    if (subCategoryId) {
      const paid = await prisma.$transaction(async (tx) => {
        const wallet = await chargeBrowseLoadMoreCredit(
          clientId,
          pageNum,
          category,
          tx,
        );
        await browsePageUnlockDAO.saveUnlockedPages(
          {
            id: crypto.randomUUID(),
            clientId,
            subCategoryId,
            unlockedPages: pageNum,
            expiresAt: nextExpiry,
          },
          tx,
        );
        return wallet;
      });
      creditWallet = paid;
      unlockedPages = pageNum;
      unlockExpiresAt = nextExpiry;
    } else {
      creditWallet = await chargeBrowseLoadMoreCredit(
        clientId,
        pageNum,
        category,
      );
    }
  }

  const profiles = await hydrateBrowseProfiles(
    await bodyguardDAO.getLockedProfilesByLocation(
      city,
      category,
      pageNum,
      sub_category,
    ),
  );
  const hasMore = await bodyguardDAO.hasMoreLockedProfilesByLocation(
    city,
    category,
    pageNum,
    sub_category,
  );

  const nextPageAlreadyUnlocked = hasMore && pageNum < unlockedPages;

  return {
    profiles,
    hasMore,
    page: pageNum,
    pageSize: LOCKED_PROFILES_PAGE_SIZE,
    unlocked_pages: unlockedPages,
    browse_unlock_expires_at: unlockExpiresAt
      ? unlockExpiresAt.toISOString()
      : null,
    loadMoreCredit:
      hasMore && !nextPageAlreadyUnlocked
        ? LOAD_MORE_LOCKED_PROFILES_CREDIT
        : 0,
    unlock_expiry_hours: getUnlockExpiryHours(),
    ...(creditWallet ? { credit: creditWallet } : {}),
  };
}

/** Prisma `EntityType` values that can appear on `unlocked_profiles`. */
const UNLOCKED_PROFILE_ENTITY_TYPES = new Set([
  "bodyguard",
  "security_guard",
  "vendor",
  "client",
]);

/**
 * @param {unknown} value
 * @returns {import("@prisma/client").EntityType}
 */
export function parseUnlockedProfileEntityType(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const entityType =
    typeof raw === "string" && raw.trim() ? raw.trim() : "bodyguard";

  if (!UNLOCKED_PROFILE_ENTITY_TYPES.has(entityType)) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      `entity_type must be one of: ${[...UNLOCKED_PROFILE_ENTITY_TYPES].join(", ")}`,
    );
  }

  return /** @type {import("@prisma/client").EntityType} */ (entityType);
}

/**
 * @param {string[]} ids
 * @returns {Promise<Record<string, unknown>[]>}
 */
async function hydrateSecurityGuardProfiles(ids) {
  if (!ids.length) return [];

  const rows = await securityGuardDAO.findByIds(ids);

  return rows.map((row) => {
    const photoKey = s3Key(row.profile_photo_url) || null;

    return {
      id: row.id,
      entity_type: "security_guard",
      name: [row.first_name, row.last_name].filter(Boolean).join(" ").trim(),
      gender: row.gender,
      photo_key: photoKey,
      photo_url: photoKey,
      category: row.is_armed ? "armed" : "unarmed",
      preferred_city: row.preferred_city,
      preferred_state: row.preferred_state,
    };
  });
}

/**
 * @param {string} clientId
 * @param {import("@prisma/client").EntityType} [entityType="bodyguard"]
 */
export async function getUnlockedProfilesForClient(
  clientId,
  entityType = "bodyguard",
) {
  clientId = requireOwnerId(clientId);
  const ids = await unlockedProfileDAO.listEntityIdsForClient(
    clientId,
    entityType,
  );

  if (entityType === "bodyguard") {
    const profiles = await bodyguardDAO.findByIds(ids);
    const hydrated = await hydrateUnlockedProfiles(profiles);
    const byId = new Map(hydrated.map((profile) => [profile.id, profile]));
    return ids
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((profile) => ({
        ...profile,
        entity_type: "bodyguard",
      }));
  }

  if (entityType === "security_guard") {
    const hydrated = await hydrateSecurityGuardProfiles(ids);
    const byId = new Map(hydrated.map((profile) => [profile.id, profile]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }

  return [];
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function readSearchTerm(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

const ADMIN_BODYGUARD_TYPES = new Set(["free", "paid", "in_house"]);

/**
 * @param {unknown} value
 * @param {Set<string>} allowed
 * @param {string} field
 * @returns {string}
 */
function readAdminFilterEnum(value, allowed, field) {
  const raw = readSearchTerm(value);
  if (!raw) return "";
  if (!allowed.has(raw)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `Invalid ${field}`);
  }
  return raw;
}

/**
 * @param {{ q?: unknown, name?: unknown, id?: unknown, city?: unknown, type?: unknown, category?: unknown, sub_category?: unknown, page?: unknown }} filters
 * @param {number} page
 * @param {number} pageSize
 */
function adminBodyguardSearchArgs(filters, page, pageSize) {
  return {
    q: readSearchTerm(filters.q),
    name: readSearchTerm(filters.name),
    id: readSearchTerm(filters.id),
    city: readSearchTerm(filters.city),
    type: readAdminFilterEnum(filters.type, ADMIN_BODYGUARD_TYPES, "type"),
    category: readSearchTerm(filters.category),
    sub_category: readSearchTerm(filters.sub_category),
    page,
    pageSize,
  };
}

/** Admin directory page size. */
export const ADMIN_BODYGUARD_PAGE_SIZE = 20;

/**
 * @param {unknown} value
 * @returns {number}
 */
function readPage(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

/**
 * Every bodyguard for an admin, with full profile fields whether `locked` is
 * true or false. Admin does not spend credits or need an unlock row.
 * Omits `cost_price`. Optional `q` matches name, codename, or id; `name` and `id` filter each.
 * `city`, `type`, `category`, and `sub_category` narrow the list to values stored on bodyguards.
 * Results are paged at 20 rows.
 *
 * @param {{ q?: unknown, name?: unknown, id?: unknown, city?: unknown, type?: unknown, category?: unknown, sub_category?: unknown, page?: unknown }} [filters]
 */
export async function getAdminBodyguards(filters = {}) {
  const pageSize = ADMIN_BODYGUARD_PAGE_SIZE;
  const requestedPage = readPage(filters.page);
  const search = adminBodyguardSearchArgs(filters, requestedPage, pageSize);
  const { rows, total } = await bodyguardDAO.searchComplete(search);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const profiles =
    page === requestedPage
      ? rows
      : (await bodyguardDAO.searchComplete({ ...search, page })).rows;
  const tiers = await creditDAO.listCreditTiers();

  const bodyguards = profiles.map((profile) =>
    toAdminBodyguardProfile(profile, tiers),
  );

  return { bodyguards, page, pageSize, total, pageCount };
}

/**
 * @param {Record<string, unknown>} profile
 * @param {CreditTier[]} tiers
 */
function toAdminBodyguardProfile(profile, tiers) {
  const { selling_price, ...rest } = profile;
  const price = typeof selling_price === "number" ? selling_price : null;
  return withApiGst({
    ...rest,
    selling_price: price,
    price,
    credit: resolveUnlockCredit(profile, tiers),
    entity_type: "bodyguard",
  });
}

/**
 * @param {unknown} value
 * @returns {"guest"|"real"}
 */
function parseFilterCatalog(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw == null || raw === "") return "real";

  const slug = String(raw).trim().toLowerCase();
  if (slug === "guest" || slug === "dummy") return "guest";
  if (slug === "real") return "real";

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "catalog must be guest or real",
  );
}

/**
 * Cities, types, categories, and sub-categories for filter dropdowns.
 * `catalog=guest` reads dummy guest_bodyguards; `catalog=real` reads live bodyguards.
 *
 * @param {unknown} [catalog]
 * @returns {Promise<{ catalog: "guest"|"real", cities: string[], types: string[], categories: string[], sub_categories: string[] }>}
 */
export async function getBodyguardFilterOptions(catalog) {
  const source = parseFilterCatalog(catalog);
  const options =
    source === "guest"
      ? await bodyguardDAO.getGuestFilterOptions()
      : await bodyguardDAO.getAdminFilterOptions();

  return { catalog: source, ...options };
}

/**
 * Whether the client may view the full profile (in-house / unlocked-by-default,
 * or a free / paid profile this client has unlocked).
 *
 * @param {string} clientId
 * @param {string} bodyguardId
 * @returns {Promise<{ unlocked: boolean; requires_unlock: boolean; type: string|null }>}
 */
export async function getBodyguardUnlockStatusForClient(clientId, bodyguardId) {
  const bodyguardMeta = await bodyguardDAO.findUnlockMeta(bodyguardId);

  if (!bodyguardMeta) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
  }

  const alwaysUnlocked =
    bodyguardMeta.type === "in_house" || bodyguardMeta.locked === false;

  const unlocked =
    alwaysUnlocked ||
    (await clientHasUnlockedBodyguard(clientId, bodyguardId));

  return {
    unlocked,
    requires_unlock: !alwaysUnlocked,
    type: bodyguardMeta.type ?? null,
  };
}

/**
 * Full unlocked profile for one bodyguard (client must have unlocked it).
 *
 * @param {string} clientId
 * @param {string} bodyguardId
 */
export async function getUnlockedBodyguardProfileForClient(
  clientId,
  bodyguardId,
) {
  clientId = requireOwnerId(clientId);
  const bodyguardMeta = await bodyguardDAO.findUnlockMeta(bodyguardId);

  if (!bodyguardMeta) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
  }

  const alwaysUnlocked =
    bodyguardMeta.type === "in_house" || bodyguardMeta.locked === false;

  if (!alwaysUnlocked) {
    const hasUnlock = await clientHasUnlockedBodyguard(clientId, bodyguardId);

    if (!hasUnlock) {
      throw new AppError(
        403,
        ErrorCodes.FORBIDDEN,
        "Profile not unlocked for this client",
      );
    }
  }

  const [profile] = await bodyguardDAO.findByIds([bodyguardId]);

  if (!profile) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
  }

  return withPresignedPhotoUrl(profile);
}

/**
 * @param {string} clientId
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 */
async function requireClientWallet(clientId, tx) {
  const wallet = await creditDAO.getCreditForClient(clientId, tx);

  if (!wallet) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      "Credit record not found for client",
    );
  }

  return wallet;
}

/**
 * Deducts credits and records an unlock for a bodyguard profile.
 * Idempotent — already-unlocked profiles are returned without charging again.
 *
 * @param {string} clientId
 * @param {string} bodyguardId
 */
export async function unlockProfileForClient(clientId, bodyguardId) {
  return unlockedProfileDAO.runInTransaction(async (tx) => {
    const bodyguard = await bodyguardDAO.findUnlockMeta(bodyguardId, tx);

    if (!bodyguard) {
      throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
    }

    const alwaysUnlocked =
      bodyguard.type === "in_house" || bodyguard.locked === false;

    if (alwaysUnlocked) {
      const wallet = await requireClientWallet(clientId, tx);
      const [profile] = await bodyguardDAO.findByIds([bodyguardId]);
      return {
        profile: await withPresignedPhotoUrl(profile),
        credit: {
          client_id: clientId,
          credits: wallet.credits,
        },
        already_unlocked: true,
      };
    }

    const existingUnlock = await unlockedProfileDAO.findByClientAndEntity(
      clientId,
      "bodyguard",
      bodyguardId,
      tx,
    );

    if (existingUnlock) {
      const wallet = await requireClientWallet(clientId, tx);
      const [profile] = await bodyguardDAO.findByIds([bodyguardId]);
      return {
        profile: await withPresignedPhotoUrl(profile),
        credit: {
          client_id: clientId,
          credits: wallet.credits,
        },
        already_unlocked: true,
      };
    }

    const spendResult = await creditService.spendCredits(
      clientId,
      {
        type: "profile_unlock",
        product: "bodyguard",
        entity_type: "bodyguard",
        entity_id: bodyguardId,
        category: bodyguard.category,
      },
      tx,
    );
    const unlockExpiryHours = getUnlockExpiryHours();
    const expires_at = new Date(Date.now() + unlockExpiryHours * 60 * 60 * 1000);
    // const expires_at = new Date(Date.now() + 2 * 60 * 1000); // 2 minutes, testing only
    await unlockedProfileDAO.createUnlock(
      {
        id: crypto.randomUUID(),
        clientId,
        entityType: "bodyguard",
        entityId: bodyguardId,
        creditsSpent: spendResult.credits_spent,
        expiresAt: expires_at
      },
      tx,
    );

    const [profile] = await bodyguardDAO.findByIds([bodyguardId]);

    return {
      profile: await withPresignedPhotoUrl(profile),
      credit: {
        client_id: clientId,
        credits: spendResult.credits,
      },
        already_unlocked: false,
      unlock_expiry_hours: unlockExpiryHours,
    };
  });
}


/** Products that expose a city lookup. */
const CITY_LOOKUP_PRODUCTS = new Set(["bodyguard", "security_guard"]);

/**
 * @param {unknown} value
 * @returns {"bodyguard"|"security_guard"}
 */
export function parseCityLookupProduct(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const product =
    typeof raw === "string" && raw.trim() ? raw.trim() : "bodyguard";

  if (!CITY_LOOKUP_PRODUCTS.has(product)) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      `product must be one of: ${[...CITY_LOOKUP_PRODUCTS].join(", ")}`,
    );
  }

  return /** @type {"bodyguard"|"security_guard"} */ (product);
}

/**
 * @param {unknown} value
 * @returns {"armed"|"unarmed"|undefined}
 */
function normalizeCitySubCategory(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !raw.trim()) return undefined;

  const slug = raw.trim().toLowerCase();
  if (slug.includes("unarmed")) return "unarmed";
  if (slug.includes("armed")) return "armed";
  return undefined;
}

/**
 * Cities that have at least one bodyguard in the given sub-category.
 *
 * @param {string|undefined} subCategory - armed / unarmed; omit for all.
 * @param {string|undefined} [category] - event / permanent; omit for all.
 * @returns {Promise<string[]>}
 */
export async function getCitiesForBodyguardSubCategory(subCategory, category) {
  const raw = Array.isArray(category) ? category[0] : category;
  const normalizedCategory =
    raw === "event" || raw === "permanent" ? raw : undefined;

  return bodyguardDAO.getCitiesForBodyguard(
    normalizeCitySubCategory(subCategory),
    normalizedCategory,
  );
}

/**
 * Cities that have at least one security guard in the given sub-category.
 *
 * @param {string|undefined} subCategory - armed / unarmed; omit for all.
 * @returns {Promise<string[]>}
 */
export async function getCitiesForSecurityGuardSubCategory(subCategory) {
  return securityGuardDAO.getCitiesForSecurityGuard(
    normalizeCitySubCategory(subCategory),
  );
}

// ─── Guest catalog (public, Redis by category) ───────────────────────────────

export const GUEST_PROFILES_PAGE_SIZE = 3;
export const GUEST_LOAD_MORE_CREDIT = 1;
const GUEST_PROFILES_CACHE_TTL_SECONDS = 60 * 60;
const FEATURED_GUEST_CACHE_KEY = "guest:profiles:featured:locked-s3";

/**
 * @param {"event"|"permanent"} category
 */
function guestProfilesCacheKey(category) {
  return `guest:profiles:${category}`;
}

/**
 * @param {string} key
 * @returns {Promise<unknown[]|null>}
 */
async function readGuestProfilesCache(key) {
  try {
    const cached = await redis.get(key);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    return Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    console.error("Guest profiles Redis read failed:", error.message);
    return null;
  }
}

/**
 * @param {string} key
 * @param {unknown[]} value
 */
async function writeGuestProfilesCache(key, value) {
  try {
    await redis.set(
      key,
      JSON.stringify(value),
      "EX",
      GUEST_PROFILES_CACHE_TTL_SECONDS,
    );
  } catch (error) {
    console.error("Guest profiles Redis write failed:", error.message);
  }
}

/**
 * @param {unknown} value
 * @returns {"event"|"permanent"}
 */
function parseGuestCategory(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "event" || raw === "permanent") return raw;

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "category must be event or permanent",
  );
}

/**
 * @param {unknown} value
 * @returns {"event"|"permanent"|undefined}
 */
function parseOptionalGuestCategory(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw == null || raw === "") return undefined;
  if (raw === "event" || raw === "permanent") return raw;

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "category must be event or permanent",
  );
}

/**
 * @param {unknown} value
 * @returns {"free"|"paid"|"in_house"|undefined}
 */
function parseGuestType(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !raw.trim()) return undefined;

  const slug = raw.trim().toLowerCase().replace(/-/g, "_");
  if (slug === "free" || slug === "paid" || slug === "in_house") return slug;

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "type must be free, paid, or in_house",
  );
}

/**
 * @param {unknown} value
 * @returns {"armed"|"unarmed"|undefined}
 */
function parseGuestSubCategory(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !raw.trim()) return undefined;

  const slug = raw.trim().toLowerCase();
  if (slug.includes("unarmed")) return "unarmed";
  if (slug.includes("armed")) return "armed";
  return undefined;
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function parseGuestPage(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return Math.max(1, parseInt(String(raw ?? 1), 10) || 1);
}

/**
 * @param {Record<string, unknown>} profile
 */
function isAlwaysUnlockedGuest(profile) {
  return profile.type === "in_house" || profile.locked === false;
}

/**
 * @param {Record<string, unknown>} row
 */
function toUnlockedGuestProfile(row) {
  const { selling_price, sort_order: _sortOrder, cgst: _cgst, sgst: _sgst, igst: _igst, ...rest } = row;

  const images = Array.isArray(row.images)
    ? row.images.flatMap((item) => {
      const media = normalizeProfileImage(item);
      return media ? [media] : [];
    })
    : [];

  return {
    ...rest,
    locked: false,
    credit: Number(row.credit) || 0,
    price: typeof selling_price === "number" ? selling_price : null,
    photo_url: s3Key(row.photo_url) || null,
    images,
  };
}

/**
 * @param {Record<string, unknown>} row
 */
function toLockedGuestListing(row) {
  return {
    id: row.id,
    gender: row.gender,
    physique: row.physique,
    experience: row.experience,
    army_regime: row.army_regime,
    skills: row.skills,
    category: row.category,
    type: row.type,
    locked: true,
    credit: Number(row.credit) || 0,
    photo_blurred_key: row.photo_blurred_key ?? null,
    photo_url: null,
    sub_category: row.sub_category,
    languages: row.languages,
    expertise: row.expertise,
  };
}

/**
 * Locked dummy photos are S3 keys (`photo_blurred_key`, or a non-HTTP `photo_url`).
 * Firebase download URLs are never used for locked teasers.
 *
 * @param {Record<string, unknown>} row
 * @returns {string|null}
 */
function guestLockedS3Key(row) {
  return s3Key(row.photo_blurred_key) || s3Key(row.photo_url) || null;
}

/**
 * @param {Record<string, unknown>} row
 */
function hydrateGuestProfile(row) {
  if (isAlwaysUnlockedGuest(row)) {
    return toUnlockedGuestProfile(row);
  }

  const listing = toLockedGuestListing(row);
  const blurredKey = guestLockedS3Key(row);
  listing.photo_blurred_key = blurredKey;
  listing.photo_url = null;

  return listing;
}

/**
 * @param {"event"|"permanent"} category
 */
async function getGuestCategoryProfiles(category) {
  const cacheKey = guestProfilesCacheKey(category);
  const cached = await readGuestProfilesCache(cacheKey);
  if (cached) {
    return cached;
  }

  const rows = await bodyguardDAO.listActiveGuestByCategory(category);
  const profiles = rows.map((row) => hydrateGuestProfile(row));
  await writeGuestProfilesCache(cacheKey, profiles);
  return profiles;
}

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function locationFromGuestRow(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!Array.isArray(value)) return null;

  for (const item of value) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (item && typeof item === "object") {
      const city = item.city ?? item.name ?? item.label;
      if (typeof city === "string" && city.trim()) return city.trim();
    }
  }

  return null;
}

/**
 * Public home teaser. No auth. All dummy listings.
 */
export async function listFeaturedGuestProfiles() {
  const cached = await readGuestProfilesCache(FEATURED_GUEST_CACHE_KEY);
  if (cached) {
    return { profiles: cached.slice(0, 6) };
  }

  const rows = await bodyguardDAO.listActiveGuestFeatured();
  const profiles = rows.map((row) => {
    const listing = hydrateGuestProfile(row);
    return {
      ...listing,
      location: locationFromGuestRow(row.preferred_job_locations),
    };
  });

  await writeGuestProfilesCache(FEATURED_GUEST_CACHE_KEY, profiles);
  return { profiles };
}

/**
 * All active guest bodyguards. Category, sub-category, and type are optional.
 *
 * @param {object} query
 * @param {unknown} [query.category]
 * @param {unknown} [query.sub_category]
 * @param {unknown} [query.type]
 */
export async function listAllGuestBodyguards({
  category,
  sub_category,
  type,
} = {}) {
  const normalizedCategory = parseOptionalGuestCategory(category);
  const normalizedSubCategory = parseGuestSubCategory(sub_category);
  const normalizedType = parseGuestType(type);

  const rows = await bodyguardDAO.listActiveGuestBodyguards({
    category: normalizedCategory,
    subCategory: normalizedSubCategory,
    type: normalizedType,
  });

  const profiles = rows.map((row) => {
    const profile = toUnlockedGuestProfile(row);
    if (profile.photo_url) return profile;

    return {
      ...profile,
      photo_blurred_key: guestLockedS3Key(row),
      photo_url: null,
    };
  });

  return {
    profiles,
    total: profiles.length,
    category: normalizedCategory ?? null,
    sub_category: normalizedSubCategory ?? null,
    type: normalizedType ?? null,
  };
}

/**
 * Public guest browse. Redis is keyed by category; sub_category and page
 * are applied after the cache read.
 *
 * @param {object} query
 * @param {unknown} query.category
 * @param {unknown} [query.sub_category]
 * @param {unknown} [query.page]
 */
export async function listGuestProfiles({ category, sub_category, page }) {
  const normalizedCategory = parseGuestCategory(category);
  const normalizedSubCategory = parseGuestSubCategory(sub_category);
  const pageNum = parseGuestPage(page);

  const profiles = await getGuestCategoryProfiles(normalizedCategory);

  const matches = normalizedSubCategory
    ? profiles.filter((profile) => profile.sub_category === normalizedSubCategory)
    : profiles;

  const start = (pageNum - 1) * GUEST_PROFILES_PAGE_SIZE;
  const slice = matches.slice(start, start + GUEST_PROFILES_PAGE_SIZE);
  const hasMore = start + GUEST_PROFILES_PAGE_SIZE < matches.length;

  return {
    profiles: slice,
    hasMore,
    page: pageNum,
    pageSize: GUEST_PROFILES_PAGE_SIZE,
    loadMoreCredit: hasMore ? GUEST_LOAD_MORE_CREDIT : 0,
  };
}

/**
 * @param {string} id
 */
export async function getGuestProfileById(id) {
  const profileId = typeof id === "string" ? id.trim() : "";
  if (!profileId) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }

  const row = await bodyguardDAO.findActiveGuestById(profileId);
  if (!row) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Guest profile not found");
  }

  const shown = toUnlockedGuestProfile(row);
  return {
    profile: withApiGst({
      ...shown,
      cgst: row.cgst,
      sgst: row.sgst,
      igst: row.igst,
    }),
  };
}

const ADMIN_EDIT_TYPES = new Set(["free", "paid", "in_house"]);
const ADMIN_EDIT_STATUSES = new Set(["idle", "occupied"]);

/**
 * @param {unknown} value
 * @returns {"real"|"dummy"}
 */
function parseAdminEditCatalog(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const slug = String(raw ?? "").trim().toLowerCase();
  if (slug === "real") return "real";
  if (slug === "dummy" || slug === "guest") return "dummy";

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "catalog must be real or dummy",
  );
}

/**
 * @param {object} body
 * @param {string} key
 * @param {number} max
 * @param {Record<string, unknown>} into
 * @param {boolean} [required]
 */
function readAdminEditString(body, key, max, into, required = false) {
  if (!Object.prototype.hasOwnProperty.call(body, key)) return;

  const value = body[key];
  if (value == null || value === "") {
    if (required) {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `${key} is required`);
    }
    into[key] = null;
    return;
  }

  if (typeof value !== "string") {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `${key} must be a string`);
  }

  const trimmed = value.trim();
  if (!trimmed) {
    if (required) {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `${key} is required`);
    }
    into[key] = null;
    return;
  }

  if (trimmed.length > max) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      `${key} must be at most ${max} characters`,
    );
  }

  into[key] = trimmed;
}

/**
 * @param {object} body
 * @param {string} key
 * @param {Set<string>} allowed
 * @param {Record<string, unknown>} into
 * @param {boolean} [nullable]
 */
function readAdminEditEnum(body, key, allowed, into, nullable = false) {
  if (!Object.prototype.hasOwnProperty.call(body, key)) return;

  const value = body[key];
  if (nullable && (value == null || value === "")) {
    into[key] = null;
    return;
  }

  if (typeof value !== "string" || !allowed.has(value)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `Invalid ${key}`);
  }

  into[key] = value;
}

/**
 * @param {object} body
 * @param {"real"|"dummy"} catalog
 * @returns {Record<string, unknown>}
 */
function readAdminProfileUpdate(body, catalog) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "Body must be an object");
  }

  /** @type {Record<string, unknown>} */
  const data = {};

  readAdminEditString(body, "name", 100, data, true);
  readAdminEditString(body, "gender", 10, data);
  readAdminEditString(body, "phone", 20, data);
  readAdminEditString(body, "experience", 20, data);
  readAdminEditString(body, "army_regime", 100, data);
  readAdminEditString(body, "category", 80, data);
  readAdminEditString(body, "sub_category", 80, data);
  readAdminEditEnum(body, "type", ADMIN_EDIT_TYPES, data);
  readAdminEditEnum(body, "status", ADMIN_EDIT_STATUSES, data);

  if (Object.prototype.hasOwnProperty.call(body, "selling_price")) {
    const value = body.selling_price;
    if (value == null || value === "") {
      data.selling_price = null;
    } else {
      const price = typeof value === "number" ? value : Number(String(value).trim());
      if (!Number.isInteger(price) || price < 0) {
        throw new AppError(
          400,
          ErrorCodes.VALIDATION_ERROR,
          "selling_price must be a whole number or empty",
        );
      }
      data.selling_price = price;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "skills")) {
    const value = body.skills;
    const list = Array.isArray(value)
      ? value
      : typeof value === "string"
        ? value.split(",")
        : null;

    if (!list || list.some((item) => typeof item !== "string")) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "skills must be a list of strings",
      );
    }

    data.skills = list.map((item) => item.trim()).filter(Boolean);
  }

  if (Object.prototype.hasOwnProperty.call(body, "locked")) {
    if (typeof body.locked !== "boolean") {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "locked must be true or false");
    }
    data.locked = body.locked;
  }

  if (data.type === "in_house") {
    data.locked = false;
  }

  if (catalog === "real" && Object.prototype.hasOwnProperty.call(body, "email")) {
    readAdminEditString(body, "email", 150, data);
  }

  const gst = gstWriteFromBody(body);
  if (gst) Object.assign(data, gst);

  if (catalog === "dummy" && Object.prototype.hasOwnProperty.call(body, "credit")) {
    const credit = typeof body.credit === "number" ? body.credit : Number(body.credit);
    if (!Number.isInteger(credit) || credit < 0) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "credit must be a whole number",
      );
    }
    data.credit = credit;
  }

  if (Object.keys(data).length === 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "No fields to update");
  }

  return data;
}

/**
 * Product name or slug from the editor. Defaults to bodyguard.
 *
 * @param {object} body
 * @returns {string}
 */
function readProfileProduct(body) {
  const raw = body.product;
  return typeof raw === "string" && raw.trim() ? raw.trim() : "bodyguard";
}

/**
 * Category and sub-category must be active rows under this product.
 * On update, a category change is also checked against the sub-category
 * that will remain on the profile.
 *
 * @param {string} productName
 * @param {Record<string, unknown>} data
 * @param {Record<string, unknown>|null} [existing]
 */
async function applyCategorySelection(productName, data, existing = null) {
  const categoryTouched = Object.prototype.hasOwnProperty.call(data, "category");
  const subTouched = Object.prototype.hasOwnProperty.call(data, "sub_category");
  if (existing && !categoryTouched && !subTouched) return;

  const category = categoryTouched ? data.category : existing?.category;
  const subCategory = subTouched ? data.sub_category : existing?.sub_category ?? null;
  const resolved = await productService.resolveBodyguardCategorySelection(
    productName,
    category,
    subCategory,
  );

  if (!existing || categoryTouched) data.category = resolved.category;
  if (!existing || subTouched) data.sub_category = resolved.sub_category;
}

/**
 * @param {Record<string, unknown>} row
 */
function toAdminGuestProfile(row) {
  const price = typeof row.selling_price === "number" ? row.selling_price : null;
  return withApiGst({
    ...row,
    selling_price: price,
    price,
    credit: Number(row.credit) || 0,
    entity_type: "bodyguard",
  });
}

const CODENAME_SOURCE_FIELDS = ["name", "phone", "pincode", "current_address"];

/**
 * @param {Record<string, unknown>} data
 * @returns {boolean}
 */
function codenameSourceChanged(data) {
  return CODENAME_SOURCE_FIELDS.some((key) =>
    Object.prototype.hasOwnProperty.call(data, key),
  );
}

/**
 * Writes `codename` from the merged profile. On update, skips when none of the
 * source fields are in the payload so unrelated edits leave the alias alone.
 *
 * @param {Record<string, unknown>} data
 * @param {Record<string, unknown>|null} [existing]
 * @param {boolean} [force]
 * @returns {Record<string, unknown>}
 */
function withCodename(data, existing = null, force = false) {
  if (!force && existing && !codenameSourceChanged(data)) return data;

  const source = {
    name: Object.prototype.hasOwnProperty.call(data, "name")
      ? data.name
      : existing?.name,
    phone: Object.prototype.hasOwnProperty.call(data, "phone")
      ? data.phone
      : existing?.phone,
    pincode: Object.prototype.hasOwnProperty.call(data, "pincode")
      ? data.pincode
      : existing?.pincode,
    current_address: Object.prototype.hasOwnProperty.call(data, "current_address")
      ? data.current_address
      : existing?.current_address,
  };

  return {
    ...data,
    codename: generateCodename(source),
  };
}

async function invalidateGuestProfileCaches() {
  try {
    await redis.del(
      guestProfilesCacheKey("event"),
      guestProfilesCacheKey("permanent"),
      FEATURED_GUEST_CACHE_KEY,
    );
  } catch (error) {
    console.error("Guest profiles Redis delete failed:", error.message);
  }
}

/**
 * @param {unknown} folder
 * @returns {"unblurred"|"blurred"|"dummy"|"assets"|"icons"|"photos"}
 */
function parsePhotoFolder(folder) {
  const value = String(Array.isArray(folder) ? folder[0] : folder ?? "")
    .trim()
    .toLowerCase();
  if (
    value === "unblurred" ||
    value === "blurred" ||
    value === "dummy" ||
    value === "assets" ||
    value === "icons" ||
    value === "photos"
  ) {
    return value;
  }
  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "folder must be unblurred, blurred, dummy, assets, icons, or photos",
  );
}

const GALLERY_CATEGORIES = ["Personal Photo", "Work Photo"];

/**
 * @param {unknown} value
 * @returns {"Personal Photo"|"Work Photo"}
 */
function parseGalleryCategory(value) {
  const raw = String(Array.isArray(value) ? value[0] : value ?? "").trim();
  if (GALLERY_CATEGORIES.includes(raw)) return /** @type {"Personal Photo"|"Work Photo"} */ (raw);
  return "Work Photo";
}

/**
 * @param {unknown} images
 * @returns {{ category: string|null, key: string }[]}
 */
function galleryItems(images) {
  if (!Array.isArray(images)) return [];
  return images.flatMap((item) => {
    const media = normalizeProfileImage(item);
    return media?.key ? [{ category: typeof media.category === "string" ? media.category : null, key: media.key }] : [];
  });
}

/**
 * @param {unknown} slot
 * @returns {"image"|"wide"}
 */
function parsePhotoSlot(slot) {
  const value = String(Array.isArray(slot) ? slot[0] : slot ?? "")
    .trim()
    .toLowerCase();
  return value === "wide" ? "wide" : "image";
}

/**
 * @param {"real"|"dummy"} source
 * @param {string} profileId
 */
async function findAdminPhotoProfile(source, profileId) {
  const existing =
    source === "dummy"
      ? await bodyguardDAO.findGuestProfileById(profileId)
      : await bodyguardDAO.findAdminProfileById(profileId);
  if (!existing) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      source === "dummy" ? "Dummy profile not found" : "Bodyguard not found",
    );
  }
  return existing;
}

/**
 * @param {"real"|"dummy"} source
 * @param {string} profileId
 * @param {Record<string, unknown>} data
 */
async function saveAdminPhotoProfile(source, profileId, data) {
  if (source === "dummy") {
    const updated = await bodyguardDAO.updateGuestProfile(profileId, data);
    await invalidateGuestProfileCaches();
    return { catalog: "dummy", profile: toAdminGuestProfile(updated) };
  }

  const updated = await bodyguardDAO.updateAdminProfile(profileId, data);
  const tiers = await creditDAO.listCreditTiers();
  return { catalog: "real", profile: toAdminBodyguardProfile(updated, tiers) };
}

/**
 * Upload into an S3 folder named by the caller.
 * `unblurred` and `blurred` also update that bodyguard row.
 * `assets` only stores the catalog image and returns its key.
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @param {unknown} folder
 * @param {Buffer} fileBuffer
 * @param {unknown} [slot]
 * @param {unknown} [category]
 */
export async function setAdminBodyguardPhoto(catalog, id, folder, fileBuffer, slot, category) {
  const photoFolder = parsePhotoFolder(folder);
  const photoSlot = parsePhotoSlot(slot);
  const ownerId = typeof id === "string" ? id.trim() : "";
  if (!ownerId || ownerId.includes("/") || ownerId.includes("..")) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }

  if (photoFolder === "assets" || photoFolder === "icons") {
    const key = await uploadBodyguardPhotoKind(photoFolder, ownerId, fileBuffer, photoSlot);
    return { folder: photoFolder, slot: photoSlot, key };
  }

  if (photoFolder === "photos") {
    const source = parseAdminEditCatalog(catalog);
    const existing = await findAdminPhotoProfile(source, ownerId);
    const key = await uploadBodyguardPhotoKind(photoFolder, ownerId, fileBuffer, photoSlot);
    const images = [
      ...galleryItems(existing.images),
      { category: parseGalleryCategory(category), key },
    ];
    const saved = await saveAdminPhotoProfile(source, ownerId, { images });
    return { ...saved, folder: photoFolder, key };
  }

  const source = parseAdminEditCatalog(catalog);
  const existing = await findAdminPhotoProfile(source, ownerId);
  const field = photoFolder === "blurred" ? "photo_blurred_key" : "photo_url";
  const previous = typeof existing[field] === "string" ? existing[field].trim() : "";
  const key = await uploadBodyguardPhotoKind(photoFolder, ownerId, fileBuffer, photoSlot);
  if (previous && previous !== key) await deleteBodyguardPhotoObject(previous);

  const saved = await saveAdminPhotoProfile(source, ownerId, { [field]: key });
  return { ...saved, folder: photoFolder, key };
}

/**
 * Delete the object in that folder. Bodyguard folders also clear the row.
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @param {unknown} folder
 * @param {unknown} [slot]
 * @param {unknown} [objectKey]
 */
export async function clearAdminBodyguardPhoto(catalog, id, folder, slot, objectKey) {
  const photoFolder = parsePhotoFolder(folder);
  const photoSlot = parsePhotoSlot(slot);
  const ownerId = typeof id === "string" ? id.trim() : "";
  if (!ownerId || ownerId.includes("/") || ownerId.includes("..")) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }

  if (photoFolder === "assets" || photoFolder === "icons") {
    await deleteBodyguardPhotoObject(bodyguardPhotoObjectKey(photoFolder, ownerId, photoSlot));
    return { folder: photoFolder, slot: photoSlot, key: null };
  }

  if (photoFolder === "photos") {
    const source = parseAdminEditCatalog(catalog);
    const existing = await findAdminPhotoProfile(source, ownerId);
    const key = typeof objectKey === "string" ? objectKey.trim() : "";
    const prefix = `Bodyguards/Unblurred/Photos/${ownerId}/`;
    if (!key.startsWith(prefix) || key.includes("..")) {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "photo key is required");
    }
    const images = galleryItems(existing.images).filter((item) => item.key !== key);
    await deleteBodyguardPhotoObject(key);
    const saved = await saveAdminPhotoProfile(source, ownerId, { images });
    return { ...saved, folder: photoFolder, key: null };
  }

  const source = parseAdminEditCatalog(catalog);
  const existing = await findAdminPhotoProfile(source, ownerId);
  const field = photoFolder === "blurred" ? "photo_blurred_key" : "photo_url";
  const previous = typeof existing[field] === "string" ? existing[field].trim() : "";
  if (previous) await deleteBodyguardPhotoObject(previous);

  const saved = await saveAdminPhotoProfile(source, ownerId, { [field]: null });
  return { ...saved, folder: photoFolder, key: null };
}

/**
 * Deletes one real or dummy profile, its stored photos, and real-profile unlock rows.
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @returns {Promise<{ catalog: "real"|"dummy", id: string }>}
 */
export async function deleteAdminBodyguardProfile(catalog, id) {
  const source = parseAdminEditCatalog(catalog);
  const profileId = typeof id === "string" ? id.trim() : "";
  if (!profileId) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }

  const existing =
    source === "dummy"
      ? await bodyguardDAO.findGuestProfileById(profileId)
      : await bodyguardDAO.findAdminProfileById(profileId);
  if (!existing) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      source === "dummy" ? "Dummy profile not found" : "Bodyguard not found",
    );
  }

  const keys = ["photo_url", "photo_blurred_key", "resume_url"].flatMap((field) => {
    const value = existing[field];
    return typeof value === "string" && value.trim() ? [value.trim()] : [];
  });
  for (const item of galleryItems(existing.images)) keys.push(item.key);
  await Promise.all(keys.map((key) => deleteBodyguardPhotoObject(key)));

  if (source === "dummy") {
    await bodyguardDAO.deleteGuestProfile(profileId);
    await invalidateGuestProfileCaches();
    return { catalog: "dummy", id: profileId };
  }

  await unlockedProfileDAO.deleteByEntity("bodyguard", profileId);
  await bodyguardDAO.deleteAdminProfile(profileId);
  return { catalog: "real", id: profileId };
}

/**
 * Admin partial update of one live bodyguard (`real`) or dummy guest (`dummy`).
 *
 * @param {unknown} catalog
 * @param {unknown} id
 * @param {unknown} body
 * @returns {Promise<{ catalog: "real"|"dummy", profile: Record<string, unknown> }>}
 */
export async function updateAdminBodyguardProfile(catalog, id, body) {
  const source = parseAdminEditCatalog(catalog);
  const profileId = typeof id === "string" ? id.trim() : "";
  if (!profileId) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "id is required");
  }

  const data = readAdminProfileUpdate(body, source);
  const productName = readProfileProduct(body);

  if (source === "dummy") {
    const existing = await bodyguardDAO.findGuestProfileById(profileId);
    if (!existing) {
      throw new AppError(404, ErrorCodes.NOT_FOUND, "Dummy profile not found");
    }

    await applyCategorySelection(productName, data, existing);
    const updated = await bodyguardDAO.updateGuestProfile(
      profileId,
      withCodename(data, existing),
    );
    await invalidateGuestProfileCaches();
    return { catalog: "dummy", profile: toAdminGuestProfile(updated) };
  }

  const existing = await bodyguardDAO.findAdminProfileById(profileId);
  if (!existing) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
  }

  await applyCategorySelection(productName, data, existing);
  const updated = await bodyguardDAO.updateAdminProfile(
    profileId,
    withCodename(data, existing),
  );
  const tiers = await creditDAO.listCreditTiers();
  return { catalog: "real", profile: toAdminBodyguardProfile(updated, tiers) };
}

/**
 * Admin create of one live bodyguard (`real`) or dummy guest (`dummy`).
 *
 * @param {unknown} catalog
 * @param {unknown} body
 * @returns {Promise<{ catalog: "real"|"dummy", profile: Record<string, unknown> }>}
 */
export async function createAdminBodyguardProfile(catalog, body) {
  const source = parseAdminEditCatalog(catalog);
  const data = readAdminProfileUpdate(body, source);

  if (typeof data.name !== "string" || !data.name) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "name is required");
  }
  Object.assign(data, gstWriteFromBody(body, { required: true }));
  if (!data.category) data.category = "permanent";
  if (!data.type) data.type = "paid";
  if (data.type === "in_house") data.locked = false;
  await applyCategorySelection(readProfileProduct(body), data, null);
  const profileData = withCodename(data, null, true);

  if (source === "dummy") {
    const created = await bodyguardDAO.createGuestProfile(profileData);
    await invalidateGuestProfileCaches();
    return { catalog: "dummy", profile: toAdminGuestProfile(created) };
  }

  const created = await bodyguardDAO.createAdminProfile({
    id: crypto.randomUUID(),
    ...profileData,
  });
  const tiers = await creditDAO.listCreditTiers();
  return { catalog: "real", profile: toAdminBodyguardProfile(created, tiers) };
}
