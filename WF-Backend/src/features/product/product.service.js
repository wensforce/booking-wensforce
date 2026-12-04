import crypto from "node:crypto";
import { ProductDao } from "../../dao/ProductDAO.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

const productDao = new ProductDao();

/**
 * Every product, category, and sub-category row (`image_key` + `image_wide_key`).
 * @returns {Promise<Array>}
 */
export async function getCatalog() {
    return productDao.getCatalog();
}

/**
 * Inserts a category under a product, or a sub-category under a category.
 *
 * @param {object} input
 * @param {"category"|"sub_category"} input.type
 * @param {string} input.parent_id
 * @param {string} input.name
 * @param {string} input.slug
 * @param {string|null} [input.description]
 * @param {string|null} [input.image_key]
 * @param {string|null} [input.image_wide_key]
 * @param {string|null} [input.icon]
 * @param {string[]} [input.tags]
 * @param {number} [input.sort_order]
 * @param {boolean} [input.is_active]
 * @returns {Promise<object>}
 */
export async function createCatalogEntry(input) {
    const parent = await productDao.findTypeById(input.parent_id);
    if (!parent) {
        throw new AppError(404, ErrorCodes.NOT_FOUND, "Parent was not found");
    }

    const expectedParent = input.type === "category" ? "product" : "category";
    if (parent.type !== expectedParent) {
        throw new AppError(
            400,
            ErrorCodes.VALIDATION_ERROR,
            input.type === "category"
                ? "A category must belong to a product"
                : "A sub-category must belong to a category",
        );
    }

    if (await productDao.slugExists(input.slug)) {
        throw new AppError(409, ErrorCodes.CONFLICT, "That slug is already in use");
    }

    try {
        return await productDao.createEntry({
            id: `pc_${crypto.randomUUID().replace(/-/g, "")}`.slice(0, 50),
            type: input.type,
            parent_id: input.parent_id,
            name: input.name,
            slug: input.slug,
            description: input.description ?? null,
            image_key: input.image_key ?? null,
            image_wide_key: input.image_wide_key ?? null,
            icon: input.icon ?? null,
            tags: input.tags?.length ? input.tags : null,
            sort_order: input.sort_order ?? 0,
            is_active: input.is_active ?? true,
        });
    } catch (error) {
        if (error && typeof error === "object" && error.code === "P2002") {
            throw new AppError(409, ErrorCodes.CONFLICT, "That slug is already in use");
        }
        throw error;
    }
}

const PROFILE_BLOCK_MESSAGE =
    "Profiles still use this category. Edit or delete those profiles first.";

const BODYGUARD_PRODUCT = "bodyguard";

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isBodyguardProduct(value) {
    return String(value || "").trim().toLowerCase() === BODYGUARD_PRODUCT;
}

/**
 * Listing key stored on a bodyguard. Catalog slugs carry that key
 * (`permanent-bodyguard`, `unarmed`). `unarmed` contains `armed`.
 *
 * @param {"category"|"sub_category"} type
 * @param {string} slug
 * @returns {"event"|"permanent"|"armed"|"unarmed"|null}
 */
export function profileValueForSlug(type, slug) {
    const value = String(slug || "").toLowerCase();
    if (type === "category") {
        if (value.includes("permanent")) return "permanent";
        if (value.includes("event")) return "event";
        return null;
    }
    if (value.includes("unarmed")) return "unarmed";
    if (value.includes("armed")) return "armed";
    return null;
}

/**
 * Value stored on a profile. Existing permanent/event and armed/unarmed slugs
 * keep those keys. Any other catalog slug is stored as itself.
 *
 * @param {"category"|"sub_category"} type
 * @param {string} slug
 * @returns {string}
 */
function optionValue(type, slug) {
    return profileValueForSlug(type, slug) || slug;
}

/**
 * @param {{ slug: string, name: string, value: string }} row
 * @param {"category"|"sub_category"} type
 * @param {string} raw
 * @returns {boolean}
 */
function matchesStoredValue(row, type, raw) {
    const name = row.name.trim().toLowerCase();
    return (
        row.value.toLowerCase() === raw ||
        row.slug.toLowerCase() === raw ||
        name === raw ||
        profileValueForSlug(type, row.slug) === raw
    );
}

/**
 * One option per active catalog row. Legacy slugs that share a key
 * (`permanent`, `event`, `armed`, `unarmed`) stay grouped so existing
 * profiles still match. Every other category and sub-category is included.
 *
 * @param {Array<{ id: string, parent_id?: string|null, name: string, slug: string }>} categories
 * @param {Array<{ id: string, parent_id?: string|null, name: string, slug: string }>} subCategories
 * @returns {Array<{ id: string, name: string, slug: string, value: string, sub_categories: Array<{ id: string, name: string, slug: string, value: string }> }>}
 */
export function groupProfileOptions(categories, subCategories) {
    /** @type {Array<{ id: string, name: string, slug: string, value: string, sub_categories: Array<{ id: string, name: string, slug: string, value: string }> }>} */
    const buckets = [];
    /** @type {Map<string, (typeof buckets)[number]>} */
    const bucketByCategoryId = new Map();

    for (const category of categories) {
        const slug = String(category.slug || "").trim();
        if (!slug) continue;

        const legacy = profileValueForSlug("category", slug);
        const existing = legacy ? buckets.find((row) => row.value === legacy) : null;
        const bucket = existing ?? {
            id: category.id,
            name: category.name,
            slug,
            value: legacy || slug,
            sub_categories: [],
        };

        if (!existing) buckets.push(bucket);
        bucketByCategoryId.set(category.id, bucket);
    }

    for (const sub of subCategories) {
        const bucket = bucketByCategoryId.get(sub.parent_id);
        const slug = String(sub.slug || "").trim();
        if (!bucket || !slug) continue;

        const value = optionValue("sub_category", slug);
        if (bucket.sub_categories.some((row) => row.value === value)) continue;
        bucket.sub_categories.push({
            id: sub.id,
            name: sub.name,
            slug,
            value,
        });
    }

    return buckets;
}

/**
 * @param {string} productId
 * @returns {Promise<ReturnType<typeof groupProfileOptions>>}
 */
async function loadCategoryOptions(productId) {
    const categories = await productDao.listActiveChildren([productId], "category");
    const subCategories = await productDao.listActiveChildren(
        categories.map((row) => row.id),
        "sub_category",
    );
    return groupProfileOptions(categories, subCategories);
}

/**
 * Resolves a product by name or slug. Profile options are bodyguard-only for now.
 *
 * @param {string} productKey
 * @returns {Promise<{ id: string, name: string, slug: string }>}
 */
async function loadBodyguardProduct(productKey) {
    const product = await productDao.findProductByKey(productKey);
    if (!product) {
        throw new AppError(404, ErrorCodes.NOT_FOUND, "Product was not found");
    }

    if (!isBodyguardProduct(product.slug) && !isBodyguardProduct(product.name)) {
        throw new AppError(
            400,
            ErrorCodes.VALIDATION_ERROR,
            "Only bodyguard profile options are available",
        );
    }

    return product;
}

/**
 * Active category and sub-category choices for one product.
 * `value` is the key stored on a bodyguard profile.
 *
 * @param {string} productKey - product name or slug
 * @returns {Promise<{ product: { id: string, name: string, slug: string }, categories: ReturnType<typeof groupProfileOptions> }>}
 */
export async function getProfileOptions(productKey) {
    const product = await productDao.findProductByKey(productKey);
    if (!product) {
        throw new AppError(404, ErrorCodes.NOT_FOUND, "Product was not found");
    }
    const categories = await loadCategoryOptions(product.id);
    return {
        product: { id: product.id, name: product.name, slug: product.slug },
        categories,
    };
}

/**
 * Confirms the category and sub-category are active rows under the product,
 * and returns the keys that can be stored on a bodyguard.
 *
 * @param {string} productKey
 * @param {unknown} category
 * @param {unknown} subCategory
 * @returns {Promise<{ category: string, sub_category: string|null }>}
 */
export async function resolveBodyguardCategorySelection(productKey, category, subCategory) {
    const product = await loadBodyguardProduct(productKey || BODYGUARD_PRODUCT);
    const categories = await loadCategoryOptions(product.id);
    const rawCategory = String(category || "").trim().toLowerCase();
    const match = categories.find((row) => matchesStoredValue(row, "category", rawCategory));

    if (!match) {
        throw new AppError(
            400,
            ErrorCodes.VALIDATION_ERROR,
            "Category is not available for this product",
        );
    }

    if (subCategory == null || subCategory === "") {
        return { category: match.value, sub_category: null };
    }

    const rawSub = String(subCategory).trim().toLowerCase();
    const sub = match.sub_categories.find((row) =>
        matchesStoredValue(row, "sub_category", rawSub),
    );

    if (!sub) {
        throw new AppError(
            400,
            ErrorCodes.VALIDATION_ERROR,
            "Sub-category is not available for this category",
        );
    }

    return { category: match.value, sub_category: sub.value };
}

/**
 * Product-category id for a bodyguard listing sub-category.
 * Listing filters use the stored value (`armed`), while browse unlocks
 * are keyed by the catalog row id.
 *
 * @param {string|undefined} category
 * @param {string|undefined} subCategory
 * @returns {Promise<string|null>}
 */
export async function resolveBodyguardSubCategoryId(category, subCategory) {
    const rawSub = String(subCategory || "").trim().toLowerCase();
    if (!rawSub) return null;

    const product = await loadBodyguardProduct(BODYGUARD_PRODUCT);
    const categories = await loadCategoryOptions(product.id);
    const rawCategory = String(category || "").trim().toLowerCase();
    const match = rawCategory
        ? categories.find((row) => matchesStoredValue(row, "category", rawCategory))
        : null;
    const pools = match ? [match] : categories;

    for (const bucket of pools) {
        const sub = bucket.sub_categories.find((row) =>
            matchesStoredValue(row, "sub_category", rawSub),
        );
        if (sub?.id) return sub.id;
    }

    return null;
}

/**
 * @param {{ type: string, slug: string }} row
 * @returns {Promise<number>}
 */
async function profilesUsing(row) {
    const type = row.type === "sub_category" ? "sub_category" : "category";
    const legacy = profileValueForSlug(type, row.slug);
    const values = [row.slug, legacy].filter(Boolean);
    return productDao.countProfiles(type, values);
}

/**
 * Updates only the photo keys and active flag.
 *
 * @param {string} id
 * @param {{ image_key?: string|null, image_wide_key?: string|null, icon?: string|null, is_active: boolean }} input
 * @returns {Promise<object>}
 */
export async function updateCatalogMedia(id, input) {
    const row = await productDao.findEntry(id);
    if (!row || (row.type !== "category" && row.type !== "sub_category")) {
        throw new AppError(404, ErrorCodes.NOT_FOUND, "Category was not found");
    }

    return productDao.updateEntry(id, {
        ...(input.image_key !== undefined ? { image_key: input.image_key } : {}),
        ...(input.image_wide_key !== undefined ? { image_wide_key: input.image_wide_key } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        is_active: input.is_active,
    });
}

/**
 * Deletes a category or sub-category when no car or bodyguard profile still uses it.
 * Covers every bodyguard type and both car identifiers. A category is also blocked
 * when one of its sub-categories still has profiles. An empty row is removed, so
 * the next catalog read omits it for admins and clients.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteCatalogEntry(id) {
    const row = await productDao.findEntry(id);
    if (!row || (row.type !== "category" && row.type !== "sub_category")) {
        throw new AppError(404, ErrorCodes.NOT_FOUND, "Category was not found");
    }

    const related = [row];
    if (row.type === "category") {
        related.push(...(await productDao.listSubCategories(row.id)));
    }

    for (const entry of related) {
        if (await profilesUsing(entry)) {
            throw new AppError(409, ErrorCodes.CONFLICT, PROFILE_BLOCK_MESSAGE);
        }
    }

    await productDao.deleteEntry(id);
}

/*
 * Per-slice reads. Disabled; getCatalog() loads the full tree in one query.
 *
 * /**
 *  * Active and inactive rows whose type is `product`.
 *  * @returns {Promise<Array>}
 *  *\/
 * export async function getProducts() {
 *     return productDao.getProducts();
 * }
 *
 * /**
 *  * Categories whose parent is the given product id.
 *  * @param {string} productId
 *  * @returns {Promise<Array>}
 *  *\/
 * export async function getCategories(productId) {
 *     return productDao.getCategories(productId);
 * }
 *
 * /**
 *  * Sub-categories whose parent is the given category id.
 *  * @param {string} categoryId
 *  * @returns {Promise<Array>}
 *  *\/
 * export async function getSubCategories(categoryId) {
 *     return productDao.getSubCategories(categoryId);
 * }
 */
