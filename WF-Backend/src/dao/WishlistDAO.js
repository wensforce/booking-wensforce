import { BaseDao } from "./BaseDAO.js";

export class WishlistDao extends BaseDao {
  /**
   * The client's wishlist, creating one when it does not exist yet.
   *
   * @param {string} clientId
   * @returns {Promise<{ id: string, client_id: string }>}
   */
  async getOrCreateByClientId(clientId) {
    const existing = await this.prisma.wishlist.findUnique({
      where: { client_id: clientId },
    });
    if (existing) return existing;

    try {
      return await this.prisma.wishlist.create({
        data: { client_id: clientId },
      });
    } catch (error) {
      if (error?.code === "P2002") {
        const raced = await this.prisma.wishlist.findUnique({
          where: { client_id: clientId },
        });
        if (raced) return raced;
      }
      throw error;
    }
  }

  /**
   * Wishlist and its lines for one client. Null when the client has no wishlist yet.
   *
   * @param {string} clientId
   */
  async findWithItemsByClientId(clientId) {
    return this.prisma.wishlist.findUnique({
      where: { client_id: clientId },
      include: {
        items: {
          where: { checked_out: false },
          orderBy: { created_at: "asc" },
          include: {
            category: { select: { name: true } },
            sub_category: { select: { name: true } },
          },
        },
      },
    });
  }

  /**
   * Open line for the same catalog product, or the same bodyguard/car when set.
   *
   * @param {string} wishlistId
   * @param {{ productId: string, entityId?: string|null }} identity
   */
  async findDuplicateItem(wishlistId, { productId, entityId }) {
    return this.prisma.wishlistItem.findFirst({
      where: {
        wishlist_id: wishlistId,
        checked_out: false,
        ...(entityId ? { entity_id: entityId } : { product_id: productId }),
      },
    });
  }

  /**
   * @param {import("@prisma/client").Prisma.WishlistItemCreateInput} data
   */
  async createItem(data) {
    return this.prisma.wishlistItem.create({ data });
  }

  /**
   * @param {string} clientId
   * @param {string} itemId
   */
  async findItemForClient(clientId, itemId) {
    return this.prisma.wishlistItem.findFirst({
      where: {
        id: itemId,
        checked_out: false,
        wishlist: { client_id: clientId },
      },
    });
  }

  /**
   * @param {string} itemId
   * @param {number} quantity
   */
  async updateItemQuantity(itemId, quantity) {
    return this.prisma.wishlistItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  /**
   * Marks a line as checked out after its booking is confirmed.
   *
   * @param {string} itemId
   */
  async markItemCheckedOut(itemId) {
    return this.prisma.wishlistItem.update({
      where: { id: itemId },
      data: { checked_out: true },
    });
  }

  /**
   * @param {string} itemId
   */
  async deleteItem(itemId) {
    return this.prisma.wishlistItem.delete({ where: { id: itemId } });
  }
}

export default WishlistDao;
