// dao/SkillDAO.js
import { BaseDao } from "./BaseDAO.js";

export class SkillDAO extends BaseDao {
  constructor() {
    super();
  }

  /** All active skills — used by GET /lookup/skills */
  async getAllActive() {
    return this.findMany(
      "skill",
      { is_active: true },
      {
        orderBy: [{ category: "asc" }, { name: "asc" }],
      },
    );
  }

  /**
   * Fetch multiple active skills by IDs.
   * Used to validate skill_ids submitted at stage 7
   * and build the pending_certificates response.
   * @param {number[]} ids
   */
  async findByIds(ids) {
    return this.findMany("skill", { id: { in: ids }, is_active: true });
  }

  /** Find one skill by slug — e.g. check for 'driving_skills' cert flow */
  async findBySlug(slug) {
    return this.findOne("skill", { slug, is_active: true });
  }

  /**
   * Fetch one skill with its full certificate_schema.
   * Used during certificate upload to validate extra_details
   * before persisting to bodyguard_skills / security_guard_skills.
   * @param {number} id
   */
  async findByIdWithSchema(id) {
    return this.prisma.skill.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        requires_certificate: true,
        certificate_schema: true,
      },
    });
  }
}

export default SkillDAO;
