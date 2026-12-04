import { BaseDao } from "./BaseDAO.js";

export class ProductDao extends BaseDao {
    /*
     * Per-slice queries. Disabled; getCatalog() reads the whole table.
     *
     * /**
     *  * Rows whose type is `product`.
     *  * @returns {Promise<Array>}
     *  *\/
     * async getProducts() {
     *     return super.findMany("productCategory", { type: "product" }, { orderBy: { created_at: "desc" } });
     * }
     *
     * /**
     *  * Categories for one product.
     *  * @param {string} productId
     *  * @returns {Promise<Array>}
     *  *\/
     * async getCategories(productId) {
     *     return super.findMany("productCategory", { type: "category", parent_id: productId }, { orderBy: { created_at: "desc" } });
     * }
     *
     * /**
     *  * Sub-categories for one category.
     *  * @param {string} categoryId
     *  * @returns {Promise<Array>}
     *  *\/
     * async getSubCategories(categoryId) {
     *     return super.findMany("productCategory", { type: "sub_category", parent_id: categoryId }, { orderBy: { created_at: "desc" } });
     * }
     */

    /** Fields returned by GET /catalog (includes phone + desktop image keys). */
    static CATALOG_SELECT = {
        id: true,
        type: true,
        parent_id: true,
        name: true,
        slug: true,
        description: true,
        image_key: true,
        image_wide_key: true,
        icon: true,
        tags: true,
        sort_order: true,
        is_active: true,
        is_asset: true,
        created_at: true,
        updated_at: true,
    };

    /**
     * Every product, category, and sub-category row, ordered for a stable tree.
     * @returns {Promise<Array>}
     */
    async getCatalog() {
        return super.findMany("productCategory", {}, {
            orderBy: [{ sort_order: "asc" }, { created_at: "asc" }],
            select: ProductDao.CATALOG_SELECT,
        });
    }

    /**
     * @param {string} id
     * @returns {Promise<{ id: string, type: string }|null>}
     */
    async findTypeById(id) {
        return this.prisma.productCategory.findUnique({
            where: { id },
            select: { id: true, type: true },
        });
    }

    /**
     * @param {string} slug
     * @returns {Promise<boolean>}
     */
    async slugExists(slug) {
        const row = await this.prisma.productCategory.findUnique({
            where: { slug },
            select: { id: true },
        });
        return Boolean(row);
    }

    /**
     * @param {object} data
     * @returns {Promise<object>}
     */
    async createEntry(data) {
        return this.prisma.productCategory.create({
            data,
            select: ProductDao.CATALOG_SELECT,
        });
    }

    /**
     * @param {string} id
     * @returns {Promise<{ id: string, type: string, slug: string }|null>}
     */
    async findEntry(id) {
        return this.prisma.productCategory.findUnique({
            where: { id },
            select: { id: true, type: true, slug: true },
        });
    }

    /**
     * Product row matched by slug or display name.
     *
     * @param {string} key
     * @returns {Promise<{ id: string, name: string, slug: string }|null>}
     */
    async findProductByKey(key) {
        const needle = String(key || "").trim().toLowerCase();
        if (!needle) return null;

        const products = await this.prisma.productCategory.findMany({
            where: { type: "product" },
            select: { id: true, name: true, slug: true },
        });

        return (
            products.find((row) => {
                const slug = String(row.slug || "").trim().toLowerCase();
                const name = String(row.name || "").trim().toLowerCase();
                return slug === needle || name === needle;
            }) ?? null
        );
    }

    /**
     * Active category or sub-category rows under the given parents.
     *
     * @param {string[]} parentIds
     * @param {"category"|"sub_category"} type
     * @returns {Promise<Array<{ id: string, parent_id: string|null, name: string, slug: string }>>}
     */
    async listActiveChildren(parentIds, type) {
        if (!parentIds.length) return [];

        return this.prisma.productCategory.findMany({
            where: {
                parent_id: { in: parentIds },
                type,
                is_active: true,
            },
            orderBy: [{ sort_order: "asc" }, { created_at: "asc" }],
            select: {
                id: true,
                parent_id: true,
                name: true,
                slug: true,
            },
        });
    }

    /**
     * @param {string} parentId
     * @returns {Promise<Array<{ id: string, type: string, slug: string }>>}
     */
    async listSubCategories(parentId) {
        return this.prisma.productCategory.findMany({
            where: { parent_id: parentId, type: "sub_category" },
            select: { id: true, type: true, slug: true },
        });
    }

    /**
     * @param {string} id
     * @param {object} data
     * @returns {Promise<object>}
     */
    async updateEntry(id, data) {
        return this.prisma.productCategory.update({
            where: { id },
            data,
            select: ProductDao.CATALOG_SELECT,
        });
    }

    /**
     * @param {string} id
     * @returns {Promise<object>}
     */
    async deleteEntry(id) {
        return this.prisma.productCategory.delete({ where: { id } });
    }

    /**
     * Profiles that still store this category or sub-category slug.
     * Counts every bodyguard type (`free`, `paid`, `in_house`), dummy bodyguards,
     * and every car (`real` and `dummy`).
     *
     * @param {"category"|"sub_category"} field
     * @param {string|string[]} value
     * @returns {Promise<number>}
     */
    async countProfiles(field, value) {
        const values = [...new Set((Array.isArray(value) ? value : [value]).filter(Boolean))];
        if (!values.length) return 0;
        const where = { [field]: { in: values } };
        const [bodyguards, guestBodyguards, cars] = await Promise.all([
            this.prisma.bodyguard.count({ where }),
            this.prisma.guestBodyguard.count({ where }),
            this.prisma.car.count({ where }),
        ]);
        return bodyguards + guestBodyguards + cars;
    }
}
