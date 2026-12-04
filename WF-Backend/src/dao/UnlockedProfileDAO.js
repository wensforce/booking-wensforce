import { BaseDao } from "./BaseDAO.js";

/**
 * A row is still unlocked when `expires_at` is unset, or still in the future.
 * The column is optional on `UnlockedProfile` and is not part of the unique key.
 *
 * @param {Date} [now]
 */
function activeExpiryWhere(now = new Date()) {
  return {
    OR: [{ expires_at: null }, { expires_at: { gt: now } }],
  };
}

/**
 * Data access for `unlocked_profiles`.
 * Knows which client unlocked which entity; profile rows live on their own DAOs.
 */
export class UnlockedProfileDAO extends BaseDao {
  /**
   * @param {string} clientId
   * @param {import("@prisma/client").EntityType} entityType
   * @param {string} entityId
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   */
  async findByClientAndEntity(clientId, entityType, entityId, tx) {
    const db = tx ?? this.prisma;
    return db.unlockedProfile.findFirst({
      where: {
        client_id: clientId,
        entity_type: entityType,
        entity_id: entityId,
        ...activeExpiryWhere(),
      },
    });
  }

  /**
   * Unlock rows for a client, newest first. Returns entity ids only.
   *
   * @param {string} clientId
   * @param {import("@prisma/client").EntityType} entityType
   * @returns {Promise<string[]>}
   */
  async listEntityIdsForClient(clientId, entityType) {
    const rows = await this.listForClient(clientId, entityType);
    return rows.map((row) => row.entity_id);
  }

  /**
   * Full unlock rows for a client, newest first.
   *
   * @param {string} clientId
   * @param {import("@prisma/client").EntityType} entityType
   */
  async listForClient(clientId, entityType) {
    return this.prisma.unlockedProfile.findMany({
      where: {
        client_id: clientId,
        entity_type: entityType,
        ...activeExpiryWhere(),
      },
      orderBy: { unlocked_at: "desc" },
    });
  }

  /**
   * @param {{
   *   id: string;
   *   clientId: string;
   *   entityType: import("@prisma/client").EntityType;
   *   entityId: string;
   *   creditsSpent: number;
   *   expiresAt: Date;
   * }} data
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   */
  /**
   * @param {import("@prisma/client").EntityType} entityType
   * @param {string} entityId
   */
  async deleteByEntity(entityType, entityId) {
    await this.prisma.unlockedProfile.deleteMany({
      where: { entity_type: entityType, entity_id: entityId },
    });
  }

  async createUnlock(data, tx) {
    const db = tx ?? this.prisma;
    const identity = {
      client_id: data.clientId,
      entity_type: data.entityType,
      entity_id: data.entityId,
    };

    // One row per client and profile. A lapsed unlock is renewed in place.
    return db.unlockedProfile.upsert({
      where: { client_id_entity_type_entity_id: identity },
      create: {
        id: data.id,
        ...identity,
        credits_spent: data.creditsSpent,
        expires_at: data.expiresAt,
      },
      update: {
        credits_spent: data.creditsSpent,
        unlocked_at: new Date(),
        expires_at: data.expiresAt,
      },
    });
  }
}
