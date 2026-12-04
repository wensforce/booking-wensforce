import { BaseDao } from "./BaseDAO.js";

const UNLOCKED_LIST_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  gender: true,
  preferred_city: true,
  preferred_state: true,
  profile_photo_url: true,
  is_armed: true,
};

export class SecurityGuardDAO extends BaseDao {
  /**
   * Rows used to hydrate a client's unlocked security-guard list.
   *
   * @param {string[]} ids
   */
  async findByIds(ids) {
    if (!ids?.length) return [];
    return this.prisma.securityGuard.findMany({
      where: { id: { in: ids } },
      select: UNLOCKED_LIST_SELECT,
    });
  }

  /**
   * Distinct, sorted cities where security guards exist for a sub-category.
   * Security guards have no `sub_category` column — armed/unarmed maps to `is_armed`.
   *
   * @param {"armed"|"unarmed"|undefined} subCategory - Omit for all guards.
   * @returns {Promise<string[]>}
   */
  async getCitiesForSecurityGuard(subCategory) {
    const rows = await this.prisma.securityGuard.findMany({
      select: { preferred_city: true },
      where: {
        preferred_city: { not: null },
        ...(subCategory ? { is_armed: subCategory === "armed" } : {}),
      },
      distinct: ["preferred_city"],
    });

    return rows
      .map((row) => row.preferred_city?.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  /**
   * Admin directory. `q` matches name, phone, email, or id.
   * `sub_category` of armed or unarmed filters `is_armed`.
   *
   * @param {{ q?: string, name?: string, id?: string, city?: string, sub_category?: string, page?: number, pageSize?: number }} [filters]
   * @returns {Promise<{ rows: object[], total: number }>}
   */
  async listForAdmin({
    q,
    name,
    id,
    city,
    sub_category,
    page = 1,
    pageSize = 20,
  } = {}) {
    /** @type {import("@prisma/client").Prisma.SecurityGuardWhereInput[]} */
    const and = [];
    /** @type {import("@prisma/client").Prisma.SecurityGuardWhereInput[]} */
    const ors = [];
    const term = q || name || "";

    if (id) ors.push({ id });
    if (term) {
      for (const field of ["id", "first_name", "last_name", "phone", "email"]) {
        ors.push({ [field]: { contains: term } });
      }
    }
    if (ors.length) and.push({ OR: ors });
    if (city) and.push({ preferred_city: city });
    if (sub_category === "armed" || sub_category === "unarmed") {
      and.push({ is_armed: sub_category === "armed" });
    }

    const where = and.length ? { AND: and } : undefined;
    const take = Math.max(1, pageSize);
    const skip = (Math.max(1, page) - 1) * take;

    const [rows, total] = await Promise.all([
      this.prisma.securityGuard.findMany({
        ...(where ? { where } : {}),
        orderBy: [{ first_name: "asc" }, { last_name: "asc" }],
        skip,
        take,
      }),
      this.prisma.securityGuard.count(where ? { where } : {}),
    ]);

    return {
      rows: rows.map((row) => {
        const label = [row.first_name, row.last_name].filter(Boolean).join(" ").trim() || "Guard";
        return {
          ...row,
          name: label,
          codename: label,
          photo_url: row.profile_photo_url ?? null,
          city: row.preferred_city ?? null,
          entity_type: "security_guard",
        };
      }),
      total,
    };
  }
}
