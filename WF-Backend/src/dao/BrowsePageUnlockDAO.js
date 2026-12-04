import { BaseDao } from "./BaseDAO.js";

/**
 * Pages a client has opened inside one catalog sub-category.
 */
export class BrowsePageUnlockDAO extends BaseDao {
  /**
   * @param {string} clientId
   * @param {string} subCategoryId
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   */
  async findByClientAndSubCategory(clientId, subCategoryId, tx) {
    const db = tx ?? this.prisma;
    return db.browsePageUnlock.findUnique({
      where: {
        client_id_sub_category_id: {
          client_id: clientId,
          sub_category_id: subCategoryId,
        },
      },
    });
  }

  /**
   * @param {{
   *   id: string;
   *   clientId: string;
   *   subCategoryId: string;
   *   unlockedPages: number;
   *   expiresAt: Date;
   * }} data
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   */
  async saveUnlockedPages(data, tx) {
    const db = tx ?? this.prisma;
    return db.browsePageUnlock.upsert({
      where: {
        client_id_sub_category_id: {
          client_id: data.clientId,
          sub_category_id: data.subCategoryId,
        },
      },
      create: {
        id: data.id,
        client_id: data.clientId,
        sub_category_id: data.subCategoryId,
        unlocked_pages: data.unlockedPages,
        expires_at: data.expiresAt,
      },
      update: {
        unlocked_pages: data.unlockedPages,
        expires_at: data.expiresAt,
      },
    });
  }
}
