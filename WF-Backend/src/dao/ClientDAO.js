/**
 * @file ClientDAO.js
 * @description Data access for `clients` table.
 */

import { BaseDao } from "./BaseDAO.js";

/**
 * Client identity lookups (profile, existence checks for other features).
 */
export class ClientDao extends BaseDao {
  /**
   * @param {string} clientId
   * @returns {Promise<import("@prisma/client").Client|null>}
   */
  async findClientById(clientId) {
    return super.findById("client", clientId);
  }

  /**
   * @param {string} email Normalized (lowercase) email.
   * @returns {Promise<import("@prisma/client").Client|null>}
   */
  async findClientByEmail(email) {
    return super.findOne("client", { email });
  }

  /**
   * @param {string} clientId
   * @param {import("@prisma/client").Prisma.ClientUpdateInput} data
   * @returns {Promise<import("@prisma/client").Client>}
   */
  async updateClientById(clientId, data) {
    return super.updateById("client", clientId, data);
  }
}

export default ClientDao;
