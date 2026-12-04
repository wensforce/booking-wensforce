import { BaseDao } from './BaseDAO.js';

/**
 * Field selections for bodyguard profiles.
 * LOCKED_PROFILE_SELECT   → catalog/browse view (before credit unlock)
 * UNLOCKED_PROFILE_SELECT → full profile view (after credit unlock)
 * Bodyguard has no relations — everything is a flat scalar/JSON field,
 * so these use Prisma's `select`, not `include`.
 */
const LOCKED_PROFILE_SELECT = {
  id: true,
  gender: true,
  physique: true,
  experience: true,
  army_regime: true,
  skills: true,
  category: true,
  type: true,
  locked: true,
  // Needed only to resolve the unlock cost from the Credit table; stripped before responding
  // on locked listings. `cost_price` is internal and never selected.
  selling_price: true,
  photo_blurred_key: true,
  sub_category: true,
  languages: true,
  skills: true,
  expertise: true,
  codename: true,
};

const UNLOCKED_PROFILE_SELECT = {
  ...LOCKED_PROFILE_SELECT,
  phone: true,
  name: true,
  kyc: true,
  preferred_job_locations: true,
  // Direct Firebase URL (incl. token) — never selected for locked listings.
  photo_url: true,
  images: true,
  status: true,
  cgst: true,
  sgst: true,
  igst: true,
};

/** Admin unlock list — every bodyguard column except internal `cost_price`. */
const ADMIN_UNLOCKED_PROFILE_SELECT = {
  id: true,
  name: true,
  codename: true,
  email: true,
  gender: true,
  dob: true,
  photo_url: true,
  photo_blurred_key: true,
  images: true,
  resume_url: true,
  avatar: true,
  locked: true,
  physique: true,
  experience: true,
  army_regime: true,
  phone: true,
  skills: true,
  languages: true,
  available_from_date: true,
  current_address: true,
  category: true,
  preferred_job_locations: true,
  referral: true,
  consent: true,
  kyc: true,
  status: true,
  type: true,
  selling_price: true,
  sub_category: true,
  expertise: true,
  cgst: true,
  sgst: true,
  igst: true,
};

const GUEST_PROFILE_SELECT = {
  id: true,
  name: true,
  codename: true,
  gender: true,
  physique: true,
  experience: true,
  army_regime: true,
  phone: true,
  skills: true,
  expertise: true,
  languages: true,
  category: true,
  sub_category: true,
  type: true,
  status: true,
  locked: true,
  credit: true,
  selling_price: true,
  photo_url: true,
  photo_blurred_key: true,
  images: true,
  kyc: true,
  preferred_job_locations: true,
  sort_order: true,
  cgst: true,
  sgst: true,
  igst: true,
};

  /**
 * @param {unknown} value
 * @returns {string|null}
 */
function cityFromPreferredLocations(value) {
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

export class BodyguardDAO extends BaseDao {
  constructor() {
    super();
  }

  // ─── Lookup ──────────────────────────────────────────────────────────────

  /** Used by auth service — login / register flow */
  async getLockedProfile(id) {
    return this.prisma.bodyguard.findUnique({
      where: { id },
      select: LOCKED_PROFILE_SELECT,
    });
  }

  /**
   * @param {unknown} value
   * @returns {"armed"|"unarmed"|undefined}
   */
  _normalizeSubCategory(value) {
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw !== "string" || !raw.trim()) {
      return undefined;
    }

    const slug = raw.trim().toLowerCase();

    if (slug === "unarmed" || slug.includes("unarmed")) {
      return "unarmed";
    }

    if (slug === "armed" || slug.includes("armed")) {
      return "armed";
    }

    return undefined;
  }

  /**
   * @param {string|undefined} city
   * @param {string} category
   * @param {string|undefined} sub_category
   * @returns {import('@prisma/client').Prisma.BodyguardWhereInput}
   */
  _lockedListingWhere(city, category, sub_category) {
    /** @type {import('@prisma/client').Prisma.BodyguardWhereInput} */
    const whereBase = { category };
    const normalized = this._normalizeSubCategory(sub_category);

    if (normalized) {
      whereBase.sub_category = normalized;
    }

    if (city) {
      // MySQL JSON path — string syntax (Prisma 7); not the PostgreSQL array form.
      whereBase.current_address = {
        path: '$.current_city',
        equals: city,
      };
    }

    return whereBase;
  }

  /**
   * One browse row per bodyguard type (`in_house`, `paid`, `free`).
   * `in_house` uses unlocked fields (always visible). `paid` / `free` use locked fields and `locked: true`.
   *
   * @param {import('@prisma/client').BodyguardType} type
   * @param {import('@prisma/client').Prisma.BodyguardWhereInput} whereBase
   * @param {number} skip
   */
  async _findBrowseProfileByType(type, whereBase, skip) {
    const isInHouse = type === 'in_house';

    return this.prisma.bodyguard.findMany({
      where: {
        type,
        ...whereBase,
        ...(isInHouse ? {} : { locked: true }),
      },
      skip,
      take: 1,
      select: isInHouse ? UNLOCKED_PROFILE_SELECT : LOCKED_PROFILE_SELECT,
    });
  }

  /**
   * Up to 3 profiles per page — one per bodyguard type (`in_house`, `paid`, `free`).
   *
   * @param {string|undefined} city
   * @param {string} category
   * @param {number} page
   */
  async getLockedProfilesByLocation(city, category, page = 1, sub_category) {
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const skip = pageNum - 1;
    const whereBase = this._lockedListingWhere(city, category, sub_category);

    const [inHouse, paid, free] = await Promise.all(
      ['in_house', 'paid', 'free'].map((type) =>
        this._findBrowseProfileByType(type, whereBase, skip),
      ),
    );

    return [...inHouse, ...paid, ...free];
  }

  /**
   * Whether another page exists after `page` (any type has a profile at the next skip index).
   *
   * @param {string|undefined} city
   * @param {string} category
   * @param {number} page
   */
  async hasMoreLockedProfilesByLocation(city, category, page = 1, sub_category) {
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const skip = pageNum;
    const whereBase = this._lockedListingWhere(city, category, sub_category);

    const nextSlices = await Promise.all(
      ['in_house', 'paid', 'free'].map(async (type) => {
        const rows = await this._findBrowseProfileByType(type, whereBase, skip);
        return rows.map(({ id }) => ({ id }));
      }),
    );

    return nextSlices.some((rows) => rows.length > 0);
  }

  /**
   * Fetch multiple bodyguards by id, with unlocked-profile field visibility.
   * Used by UnlockedProfileDAO/service layer to hydrate a client's unlock list —
   * this DAO only knows about Bodyguard, not about who unlocked what.
   */
  async findByIds(ids) {
    if (!ids?.length) return [];
    return this.prisma.bodyguard.findMany({
      where: { id: { in: ids } },
      select: UNLOCKED_PROFILE_SELECT,
    });
  }

  /**
   * @param {string[]} ids
   * @returns {Promise<{ id: string, codename: string|null }[]>}
   */
  async findCodenamesByIds(ids) {
    if (!ids?.length) return [];
    return this.prisma.bodyguard.findMany({
      where: { id: { in: ids } },
      select: { id: true, codename: true, cgst: true, sgst: true, igst: true },
    });
  }

  /**
   * Every bodyguard, locked or not, with full profile fields. Omits `cost_price`.
   * `name` is a partial match. `id` is exact. `q` matches name, codename, or id.
   * `city`, `type`, `category`, and `sub_category` are exact matches.
   * Empty filters return all. Pages are 20 rows.
   *
   * @param {{
   *   q?: string,
   *   name?: string,
   *   id?: string,
   *   city?: string,
   *   type?: string,
   *   category?: string,
   *   sub_category?: string,
   *   page?: number,
   *   pageSize?: number,
   * }} [filters]
   * @returns {Promise<{ rows: object[], total: number }>}
   */
  async searchComplete({
    q,
    name,
    id,
    city,
    type,
    category,
    sub_category,
    page = 1,
    pageSize = 20,
  } = {}) {
    /** @type {import('@prisma/client').Prisma.BodyguardWhereInput[]} */
    const and = [];
    /** @type {import('@prisma/client').Prisma.BodyguardWhereInput[]} */
    const ors = [];

    if (id) {
      ors.push({ id });
    }
    if (name) {
      ors.push({ name: { contains: name } }, { codename: { contains: name } });
    }
    if (q) {
      ors.push(
        { id: { contains: q } },
        { name: { contains: q } },
        { codename: { contains: q } },
      );
    }
    if (ors.length) {
      and.push({ OR: ors });
    }
    if (type) {
      and.push({ type });
    }
    if (category) {
      and.push({ category });
    }
    if (sub_category) {
      and.push({ sub_category });
    }
    if (city) {
      and.push({
        current_address: {
          path: "$.current_city",
          equals: city,
        },
      });
    }

    const where = and.length ? { AND: and } : undefined;
    const take = Math.max(1, pageSize);
    const skip = (Math.max(1, page) - 1) * take;

    const [rows, total] = await Promise.all([
      this.prisma.bodyguard.findMany({
        ...(where ? { where } : {}),
        select: ADMIN_UNLOCKED_PROFILE_SELECT,
        orderBy: { name: "asc" },
        skip,
        take,
      }),
      this.prisma.bodyguard.count(where ? { where } : {}),
    ]);

    return { rows, total };
  }

  /**
   * Fields needed to decide whether a profile is always visible or must be unlocked.
   *
   * @param {string} id
   * @param {import('@prisma/client').Prisma.TransactionClient} [tx]
   */
  async findUnlockMeta(id, tx) {
    const db = tx ?? this.prisma;
    return db.bodyguard.findUnique({
      where: { id },
      select: { id: true, category: true, type: true, locked: true },
    });
  }
  /**
   * @param {string} id
   * @returns {import('@prisma/client').BodyguardStatus}
   */
  async getBodyguardStatus(id){
    return this.prisma.bodyguard.findUnique({
      where: { id },
      select: { status: true },
    });
  }
  /**
   * @param {string} id
   * @param {import('@prisma/client').BodyguardStatus} status
   */ 
  async setBodyguardStatus(id, status){
    return this.prisma.bodyguard.update({
      where: { id },
      data: { status },
    });
  }

  /**
   * Distinct, sorted cities (from `current_address.current_city`) where
   * bodyguards exist for a sub-category.
   *
   * @param {"armed"|"unarmed"|undefined} subCategory - Omit for all bodyguards.
   * @param {"event"|"permanent"|undefined} [category] - Omit for all categories.
   * @returns {Promise<string[]>}
   */
  async getCitiesForBodyguard(subCategory, category) {
    const normalized = this._normalizeSubCategory(subCategory);
    const rows = await this.prisma.bodyguard.findMany({
      select: { current_address: true },
      where: {
        current_address: { not: null },
        ...(normalized ? { sub_category: normalized } : {}),
        ...(category ? { category } : {}),
      },
    });

    const cities = new Map();
    for (const { current_address } of rows) {
      const city =
        current_address && typeof current_address === "object"
          ? current_address.current_city
          : null;
      if (typeof city === "string" && city.trim()) {
        const trimmed = city.trim();
        const key = trimmed.toLowerCase();
        if (!cities.has(key)) cities.set(key, trimmed);
      }
    }

    return [...cities.values()].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Distinct filter values that exist on at least one bodyguard.
   * Cities come from `current_address.current_city`. Null sub-categories are omitted.
   *
   * @returns {Promise<{ cities: string[], types: string[], categories: string[], sub_categories: string[] }>}
   */
  async getAdminFilterOptions() {
    const [typeRows, categoryRows, subCategoryRows, addressRows] = await Promise.all([
      this.prisma.bodyguard.findMany({
        distinct: ["type"],
        select: { type: true },
      }),
      this.prisma.bodyguard.findMany({
        distinct: ["category"],
        select: { category: true },
      }),
      this.prisma.bodyguard.findMany({
        distinct: ["sub_category"],
        select: { sub_category: true },
        where: { sub_category: { not: null } },
      }),
      this.prisma.bodyguard.findMany({
        select: { current_address: true },
        where: { current_address: { not: null } },
      }),
    ]);

    const cities = new Map();
    for (const { current_address } of addressRows) {
      const city =
        current_address && typeof current_address === "object"
          ? current_address.current_city
          : null;
      if (typeof city === "string" && city.trim()) {
        const trimmed = city.trim();
        const key = trimmed.toLowerCase();
        if (!cities.has(key)) cities.set(key, trimmed);
      }
    }

    return {
      cities: [...cities.values()].sort((a, b) => a.localeCompare(b)),
      types: typeRows.map((row) => row.type).filter(Boolean).sort(),
      categories: categoryRows.map((row) => row.category).filter(Boolean).sort(),
      sub_categories: subCategoryRows
        .map((row) => row.sub_category)
        .filter(Boolean)
        .sort(),
    };
  }

  /**
   * Distinct filter values on active guest bodyguards.
   * Cities come from `preferred_job_locations`.
   *
   * @returns {Promise<{ cities: string[], types: string[], categories: string[], sub_categories: string[] }>}
   */
  async getGuestFilterOptions() {
    const [typeRows, categoryRows, subCategoryRows, locationRows] =
      await Promise.all([
        this.prisma.guestBodyguard.findMany({
          where: { is_active: true },
          distinct: ["type"],
          select: { type: true },
        }),
        this.prisma.guestBodyguard.findMany({
          where: { is_active: true },
          distinct: ["category"],
          select: { category: true },
        }),
        this.prisma.guestBodyguard.findMany({
          where: { is_active: true, sub_category: { not: null } },
          distinct: ["sub_category"],
          select: { sub_category: true },
        }),
        this.prisma.guestBodyguard.findMany({
          where: {
            is_active: true,
            preferred_job_locations: { not: null },
          },
          select: { preferred_job_locations: true },
        }),
      ]);

    const cities = new Map();
    for (const { preferred_job_locations } of locationRows) {
      const city = cityFromPreferredLocations(preferred_job_locations);
      if (!city) continue;
      const key = city.toLowerCase();
      if (!cities.has(key)) cities.set(key, city);
    }

    return {
      cities: [...cities.values()].sort((a, b) => a.localeCompare(b)),
      types: typeRows.map((row) => row.type).filter(Boolean).sort(),
      categories: categoryRows.map((row) => row.category).filter(Boolean).sort(),
      sub_categories: subCategoryRows
        .map((row) => row.sub_category)
        .filter(Boolean)
        .sort(),
    };
  }

  // ─── Guest catalog ───────────────────────────────────────────────────────

  /**
   * Active dummy guest profiles for one bodyguard category.
   *
   * @param {"event"|"permanent"} category
   */
  async listActiveGuestByCategory(category) {
    return this.prisma.guestBodyguard.findMany({
      where: { category, is_active: true },
      orderBy: [{ sub_category: "asc" }, { sort_order: "asc" }, { id: "asc" }],
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   */
  async findActiveGuestById(id) {
    return this.prisma.guestBodyguard.findFirst({
      where: { id, is_active: true },
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * All active dummy guest profiles. Optional category, sub-category, and type.
   *
   * @param {object} [filters]
   * @param {"event"|"permanent"} [filters.category]
   * @param {"armed"|"unarmed"} [filters.subCategory]
   * @param {"free"|"paid"|"in_house"} [filters.type]
   */
  async listActiveGuestBodyguards(filters = {}) {
    const { category, subCategory, type } = filters;

    return this.prisma.guestBodyguard.findMany({
      where: {
        is_active: true,
        ...(category ? { category } : {}),
        ...(subCategory ? { sub_category: subCategory } : {}),
        ...(type ? { type } : {}),
      },
      orderBy: [
        { category: "asc" },
        { sub_category: "asc" },
        { sort_order: "asc" },
        { id: "asc" },
      ],
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * Public home teaser — 6 locked dummy profiles with an S3 blurred teaser.
   */
  async listActiveGuestFeatured() {
    return this.prisma.guestBodyguard.findMany({
      where: {
        is_active: true,
        locked: true,
        NOT: { type: "in_house" },
        photo_blurred_key: { not: null },
      },
      orderBy: [{ sort_order: "asc" }, { id: "asc" }],
      take: 6,
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   */
  async findAdminProfileById(id) {
    return this.prisma.bodyguard.findUnique({
      where: { id },
      select: ADMIN_UNLOCKED_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   * @param {import("@prisma/client").Prisma.BodyguardUpdateInput} data
   */
  async updateAdminProfile(id, data) {
    return this.prisma.bodyguard.update({
      where: { id },
      data,
      select: ADMIN_UNLOCKED_PROFILE_SELECT,
    });
  }

  /**
   * @param {import("@prisma/client").Prisma.BodyguardCreateInput} data
   */
  async createAdminProfile(data) {
    return this.prisma.bodyguard.create({
      data,
      select: ADMIN_UNLOCKED_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   */
  async deleteAdminProfile(id) {
    await this.prisma.bodyguard.delete({ where: { id } });
  }

  /**
   * Dummy guest row, including inactive profiles an admin may still edit.
   *
   * @param {string} id
   */
  async findGuestProfileById(id) {
    return this.prisma.guestBodyguard.findUnique({
      where: { id },
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   * @param {import("@prisma/client").Prisma.GuestBodyguardUpdateInput} data
   */
  async updateGuestProfile(id, data) {
    return this.prisma.guestBodyguard.update({
      where: { id },
      data,
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * @param {import("@prisma/client").Prisma.GuestBodyguardCreateInput} data
   */
  async createGuestProfile(data) {
    return this.prisma.guestBodyguard.create({
      data,
      select: GUEST_PROFILE_SELECT,
    });
  }

  /**
   * @param {string} id
   */
  async deleteGuestProfile(id) {
    await this.prisma.guestBodyguard.delete({ where: { id } });
  }
}