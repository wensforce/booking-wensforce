import api from "./axios";

/**
 * Full product / category / sub-category catalog.
 * @returns {Promise<unknown>}
 */
export const getCatalog = async () => {
    const response = await api.get("/catalog");
    return response.data;
};

/**
 * Active category and sub-category choices for one product.
 * `product` is the product name or slug. Bodyguard only for now.
 *
 * @param {string} product
 * @returns {Promise<{ product: { id: string, name: string, slug: string }, categories: Array<{ id: string, name: string, slug: string, value: string, sub_categories: Array<{ id: string, name: string, slug: string, value: string }> }> }>}
 */
export const getProfileOptions = async (product) => {
    const name = typeof product === "string" ? product.trim() : "";
    if (!name) {
        throw new Error("Product name is required");
    }
    const response = await api.get("/catalog/options", { params: { product: name } });
    return response.data;
};

/**
 * Admin create for a category or sub-category.
 * @param {object} body
 * @returns {Promise<unknown>}
 */
export const createCatalogEntry = async (body) => {
    const response = await api.post("/catalog", body);
    return response.data;
};

/**
 * Admin update of photos and active status.
 * @param {string} id
 * @param {{ image_key: string|null, image_wide_key: string|null, icon?: string|null, is_active: boolean }} body
 * @returns {Promise<unknown>}
 */
export const updateCatalogEntry = async (id, body) => {
    const response = await api.patch(`/catalog/${id}`, body);
    return response.data;
};

/**
 * Admin delete of a category or sub-category.
 * @param {string} id
 * @returns {Promise<unknown>}
 */
export const deleteCatalogEntry = async (id) => {
    const response = await api.delete(`/catalog/${id}`);
    return response.data;
};

/*
 * Per-slice catalog requests. Disabled; the app loads the tree once via getCatalog().
 *
 * /**
 *  * Products only.
 *  * @returns {Promise<unknown>}
 *  *\/
 * export const getProducts = async () => {
 *     const response = await api.get("/products");
 *     return response.data;
 * };
 *
 * /**
 *  * Categories for one product.
 *  * @param {string} productId
 *  * @returns {Promise<unknown>}
 *  *\/
 * export const getCategories = async (productId) => {
 *     if (!productId) {
 *         throw new Error("Product ID is required");
 *     }
 *     const response = await api.get(`/categories/${productId}`);
 *     return response.data;
 * };
 *
 * /**
 *  * Sub-categories for one category.
 *  * @param {string} categoryId
 *  * @returns {Promise<unknown>}
 *  *\/
 * export const getSubCategories = async (categoryId) => {
 *     if (!categoryId) {
 *         throw new Error("Category ID is required");
 *     }
 *     const response = await api.get(`/sub-categories/${categoryId}`);
 *     return response.data;
 * };
 */
