import { BaseDao } from "./BaseDAO.js";

const PAGE_SIZE = 10;

const PUBLIC_SELECT = {
  id: true,
  car_name: true,
  car_model: true,
  brand_name: true,
  year_of_manufacture: true,
  seating_capacity: true,
  category: true,
  sub_category: true,
  selling_price: true,
  pricing: true,
  extra_hour_price: true,
  extra_km_price: true,
  outstation_per_km: true,
  outstation_min_km_per_day: true,
  city: true,
  state: true,
  photo_key: true,
  images_key: true,
  vendor_name: true,
};

export class CarDao extends BaseDao {
  /**
   * Approved cars for the public listing.
   *
   * @param {{ category: string, sub_category: string, city: string, page: number }} query
   */
  async listApproved(query) {
    /** @type {import("@prisma/client").Prisma.CarWhereInput} */
    const where = {
      status: "approved",
      Identifier: "real",
      category: query.category,
      sub_category: query.sub_category,
      ...(query.city ? { city: query.city } : {}),
    };

    const page = Math.max(1, query.page);
    const [total, rows] = await Promise.all([
      this.prisma.car.count({ where }),
      this.prisma.car.findMany({
        where,
        select: PUBLIC_SELECT,
        orderBy: [{ created_at: "desc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    return { rows, total, page, pageSize: PAGE_SIZE };
  }

  /**
   * Approved dummy cars for the guest listing. City is not part of the filter.
   *
   * @param {{ category: string, sub_category: string, page: number }} query
   */
  async listGuest(query) {
    /** @type {import("@prisma/client").Prisma.CarWhereInput} */
    const where = {
      status: "approved",
      Identifier: "dummy",
      category: query.category,
      sub_category: query.sub_category,
    };

    const page = Math.max(1, query.page);
    const [total, rows] = await Promise.all([
      this.prisma.car.count({ where }),
      this.prisma.car.findMany({
        where,
        select: PUBLIC_SELECT,
        orderBy: [{ created_at: "desc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    return { rows, total, page, pageSize: PAGE_SIZE };
  }

  /**
   * Distinct cities that have an approved real car for this catalog pair.
   *
   * @param {string|undefined} category
   * @param {string|undefined} subCategory
   * @returns {Promise<string[]>}
   */
  async getCities(category, subCategory) {
    const rows = await this.prisma.car.findMany({
      where: {
        status: "approved",
        Identifier: "real",
        city: { not: null },
        ...(category ? { category } : {}),
        ...(subCategory ? { sub_category: subCategory } : {}),
      },
      select: { city: true },
      distinct: ["city"],
    });

    return rows
      .map((row) => row.city?.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  /**
   * Names and photos for wishlist lines.
   *
   * @param {string[]} ids
   */
  async findSummariesByIds(ids) {
    if (ids.length === 0) return [];
    return this.prisma.car.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        car_name: true,
        brand_name: true,
        car_model: true,
        photo_key: true,
        pricing: true,
        status: true,
        cgst: true,
        sgst: true,
        igst: true,
      },
    });
  }

  /**
   * Admin directory. `identifier` is `real` or `dummy` on `Car.Identifier`.
   * `q` matches name or id.
   *
   * @param {{ q?: string, name?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, identifier?: "real"|"dummy", page?: number, pageSize?: number }} [filters]
   * @returns {Promise<{ rows: object[], total: number }>}
   */
  async listForAdmin({
    q,
    name,
    id,
    city,
    category,
    sub_category,
    vendor_name,
    identifier = "real",
    page = 1,
    pageSize = 20,
  } = {}) {
    /** @type {import("@prisma/client").Prisma.CarWhereInput[]} */
    const and = [{ Identifier: identifier }];
    /** @type {import("@prisma/client").Prisma.CarWhereInput[]} */
    const ors = [];
    const term = q || name || "";

    if (id) ors.push({ id });
    if (term) {
      for (const field of ["id", "car_name", "brand_name", "car_model", "vendor_name"]) {
        ors.push({ [field]: { contains: term } });
      }
    }
    if (ors.length) and.push({ OR: ors });
    if (city) and.push({ city });
    if (category) and.push({ category });
    if (sub_category) and.push({ sub_category });
    if (vendor_name) and.push({ vendor_name });

    const where = and.length ? { AND: and } : undefined;
    const take = Math.max(1, pageSize);
    const skip = (Math.max(1, page) - 1) * take;

    const [rows, total] = await Promise.all([
      this.prisma.car.findMany({
        ...(where ? { where } : {}),
        orderBy: { car_name: "asc" },
        skip,
        take,
      }),
      this.prisma.car.count(where ? { where } : {}),
    ]);

    return {
      rows: rows.map((row) => {
        const label = row.car_name?.trim() || "Car";
        return {
          ...row,
          name: label,
          codename: label,
          photo_url: row.photo_key ?? null,
          entity_type: "car",
        };
      }),
      total,
    };
  }

  /**
   * Distinct cities, vendors, categories, and sub-categories on real or dummy cars.
   * Cars have no type, so `types` is always empty.
   *
   * @param {"real"|"dummy"} [identifier="real"]
   * @returns {Promise<{ cities: string[], types: string[], categories: string[], sub_categories: string[], vendors: string[] }>}
   */
  async getFilterOptions(identifier = "real") {
    const base = { Identifier: identifier };
    const [cityRows, categoryRows, subCategoryRows, vendorRows] = await Promise.all([
      this.prisma.car.findMany({
        where: { ...base, city: { not: null } },
        distinct: ["city"],
        select: { city: true },
      }),
      this.prisma.car.findMany({
        where: base,
        distinct: ["category"],
        select: { category: true },
      }),
      this.prisma.car.findMany({
        where: { ...base, sub_category: { not: null } },
        distinct: ["sub_category"],
        select: { sub_category: true },
      }),
      this.prisma.car.findMany({
        where: { ...base, vendor_name: { not: null } },
        distinct: ["vendor_name"],
        select: { vendor_name: true },
      }),
    ]);

    const sort = (values) =>
      values
        .map((value) => (typeof value === "string" ? value.trim() : ""))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));

    return {
      cities: sort(cityRows.map((row) => row.city)),
      types: [],
      categories: sort(categoryRows.map((row) => row.category)),
      sub_categories: sort(subCategoryRows.map((row) => row.sub_category)),
      vendors: sort(vendorRows.map((row) => row.vendor_name)),
    };
  }

  /**
   * Dummy catalog: cars whose `Identifier` is `dummy`.
   *
   * @param {{ q?: string, name?: string, id?: string, city?: string, category?: string, sub_category?: string, vendor_name?: string, page?: number, pageSize?: number }} [filters]
   */
  async listDummy(filters = {}) {
    return this.listForAdmin({ ...filters, identifier: "dummy" });
  }

  async findById(id) {
    return this.prisma.car.findUnique({ where: { id } });
  }

  /**
   * @param {import("@prisma/client").Prisma.CarCreateInput} data
   */
  async create(data) {
    return this.prisma.car.create({ data });
  }

  /**
   * @param {string} id
   * @param {import("@prisma/client").Prisma.CarUpdateInput} data
   */
  async update(id, data) {
    return this.prisma.car.update({ where: { id }, data });
  }

  /**
   * @param {string} id
   */
  async delete(id) {
    return this.prisma.car.delete({ where: { id } });
  }

  async findApprovedById(id, category, subCategory) {
    return this.findPublicById(id, category, subCategory, "real");
  }

  /**
   * One approved dummy car. Used when a guest opens a listing card.
   *
   * @param {string} id
   * @param {string} category
   * @param {string} subCategory
   */
  async findGuestById(id, category, subCategory) {
    return this.findPublicById(id, category, subCategory, "dummy");
  }

  /**
   * @param {string} id
   * @param {string} category
   * @param {string} subCategory
   * @param {"real"|"dummy"} identifier
   */
  async findPublicById(id, category, subCategory, identifier) {
    return this.prisma.car.findFirst({
      where: {
        id,
        status: "approved",
        Identifier: identifier,
        category,
        sub_category: subCategory,
      },
      select: PUBLIC_SELECT,
    });
  }
}
