import * as productService from "./product.service.js";
import { redis } from "../../config/redis.js";
import {
  CatalogEntryIdSchema,
  CreateCatalogEntrySchema,
  UpdateCatalogMediaSchema,
  parseBody,
} from "./product.validation.js";

const CATALOG_CACHE_KEY = "catalog";
const CACHE_TTL_SECONDS = 60 * 60 * 24;

/**
 * @param {string} key
 * @returns {Promise<unknown|null>}
 */
async function readCache(key) {
  const cached = await redis.get(key);
  if (!cached) return null;
  return JSON.parse(cached);
}

/**
 * @param {string} key
 * @param {unknown} value
 */
async function writeCache(key, value) {
  await redis.set(key, JSON.stringify(value), "EX", CACHE_TTL_SECONDS);
}
 /**
 * GET /catalog/options?product=
 * Active category and sub-category choices for one product name or slug.
 * Bodyguard only for now.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function getProfileOptions(req, res) {
  const raw = Array.isArray(req.query.product) ? req.query.product[0] : req.query.product;
  const product = typeof raw === "string" ? raw.trim() : "";
  if (!product) {
    return res.status(400).json({
      success: false,
      error_code: "VALIDATION_ERROR",
      message: "product is required",
    });
  }

  const options = await productService.getProfileOptions(product);
  return res.json(options);
}

/**
 * Returns every product, category, and sub-category, using one Redis key.
 * Each row includes `image_key` and `image_wide_key`; the client picks by layout.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function getCatalog(req, res) {
  try {
    const cachedCatalog = await readCache(CATALOG_CACHE_KEY);
    if (cachedCatalog) {
      return res.json(cachedCatalog);
    }

    const catalog = await productService.getCatalog();
    await writeCache(CATALOG_CACHE_KEY, catalog);
    return res.json(catalog);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

/**
 * Admin create for a category or sub-category. Drops the catalog cache so the
 * next GET /catalog reads the new row.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function createCatalogEntry(req, res) {
  const body = parseBody(CreateCatalogEntrySchema, req.body);
  const row = await productService.createCatalogEntry(body);
  await redis.del(CATALOG_CACHE_KEY);
  return res.status(201).json(row);
}

/**
 * Admin edit of photos and active status. Drops the catalog cache.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function updateCatalogMedia(req, res) {
  const { id } = parseBody(CatalogEntryIdSchema, req.params);
  const body = parseBody(UpdateCatalogMediaSchema, req.body);
  const row = await productService.updateCatalogMedia(id, body);
  await redis.del(CATALOG_CACHE_KEY);
  return res.json(row);
}

/**
 * Admin delete. Refuses when profiles still use the category.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function deleteCatalogEntry(req, res) {
  const { id } = parseBody(CatalogEntryIdSchema, req.params);
  await productService.deleteCatalogEntry(id);
  await redis.del(CATALOG_CACHE_KEY);
  return res.json({ success: true });
}

/*
 * Individual Redis caches. Disabled in favor of the single `catalog` key above.
 * Each handler loaded one slice, cached it under its own key, and returned only that slice.
 *
 * const PRODUCT_CACHE_KEY = "products";
 * const CATEGORY_CACHE_KEY = "categories";
 * const SUB_CATEGORY_CACHE_KEY = "sub_categories";
 *
 * /**
 *  * Builds a per-parent Redis key such as `categories:{productId}`.
 *  *
 *  * @param {string} key
 *  * @param {string} name
 *  * @returns {string}
 *  *\/
 * function getCacheKey(key, name) {
 *   return `${key}:${name}`;
 * }
 *
 * /**
 *  * Products only. Cached at the Redis key `products`.
 *  *
 *  * @param {import("express").Request} req
 *  * @param {import("express").Response} res
 *  *\/
 * export async function getProducts(req, res) {
 *   try {
 *     const cachedProducts = await readCache(PRODUCT_CACHE_KEY);
 *     if (cachedProducts) {
 *       return res.json(cachedProducts);
 *     }
 *
 *     const products = await productService.getProducts();
 *     await writeCache(PRODUCT_CACHE_KEY, products);
 *     return res.json(products);
 *   } catch (error) {
 *     return res.status(500).json({ message: error.message });
 *   }
 * }
 *
 * /**
 *  * Categories for one product. Cached at `categories:{productId}`.
 *  *
 *  * @param {import("express").Request} req
 *  * @param {import("express").Response} res
 *  *\/
 * export async function getCategories(req, res) {
 *   try {
 *     const cacheKey = getCacheKey(CATEGORY_CACHE_KEY, req.params.productId);
 *     const cachedCategories = await readCache(cacheKey);
 *     if (cachedCategories) {
 *       return res.json(cachedCategories);
 *     }
 *
 *     const categories = await productService.getCategories(req.params.productId);
 *     await writeCache(cacheKey, categories);
 *     return res.json(categories);
 *   } catch (error) {
 *     return res.status(500).json({ message: error.message });
 *   }
 * }
 *
 * /**
 *  * Sub-categories for one category. Cached at `sub_categories:{categoryId}`.
 *  *
 *  * @param {import("express").Request} req
 *  * @param {import("express").Response} res
 *  *\/
 * export async function getSubCategories(req, res) {
 *   try {
 *     const cacheKey = getCacheKey(
 *       SUB_CATEGORY_CACHE_KEY,
 *       req.params.categoryId,
 *     );
 *     const cachedSubcategories = await readCache(cacheKey);
 *     if (cachedSubcategories) {
 *       return res.json(cachedSubcategories);
 *     }
 *
 *     const subCategories = await productService.getSubCategories(
 *       req.params.categoryId,
 *     );
 *     await writeCache(cacheKey, subCategories);
 *     return res.json(subCategories);
 *   } catch (error) {
 *     return res.status(500).json({ message: error.message });
 *   }
 * }
 */
