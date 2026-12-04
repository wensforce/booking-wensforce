/**
 * @file BaseDAO.js
 * @description Table-agnostic DAO base class using Prisma Client.
 *
 * Provides reusable CRUD primitives that delegate to Prisma's query API.
 * Subclass this and add domain-specific methods:
 *   class AuthDao extends BaseDao { ... }
 *
 * The prisma instance is imported from config/db.js which provides
 * either a real PrismaClient (dev / prod) or a mock (test).
 */

import { prisma } from '../config/db.js';

export class BaseDao {
  constructor() {
    /** @type {import('@prisma/client').PrismaClient} */
    this.prisma = prisma;
  }

  // ─── Read operations ──────────────────────────────────────────────────────

  /**
   * Finds a single row by primary key.
   *
   * @param {string}        model - Prisma model name (camelCase, e.g. 'bodyguard').
   * @param {number|string} id    - Primary key value.
   * @returns {Promise<Object|null>}
   */
  async findById(model, id) {
    return this.prisma[model].findUnique({ where: { id } });
  }

  /**
   * Finds the first row matching the given where clause.
   *
   * @param {string} model - Prisma model name.
   * @param {Object} where - Prisma where clause.
   * @returns {Promise<Object|null>}
   */
  async findOne(model, where) {
    return this.prisma[model].findFirst({ where });
  }

  /**
   * Finds all rows matching the where clause with optional pagination.
   *
   * @param {string} model            - Prisma model name.
   * @param {Object} [where={}]       - Prisma where clause (default: all rows).
   * @param {Object} [options]
   * @param {Object} [options.orderBy] - Prisma orderBy clause.
   * @param {number} [options.take]    - Max rows to return.
   * @param {number} [options.skip]    - Rows to skip.
   * @param {Object} [options.select]  - Fields to select.
   * @returns {Promise<Array>}
   */
  async findMany(model, where = {}, options = {}) {
    const query = { where };
    if (options.orderBy) query.orderBy = options.orderBy;
    if (options.take)    query.take = options.take;
    if (options.skip)    query.skip = options.skip;
    if (options.select)  query.select = options.select;
    return this.prisma[model].findMany(query);
  }

  // ─── Write operations ─────────────────────────────────────────────────────

  /**
   * Inserts a new row and returns the created record.
   *
   * @param {string} model - Prisma model name.
   * @param {Object} data  - Data to insert.
   * @returns {Promise<Object>} The created row (with DB-generated fields).
   */
  async create(model, data) {
    return this.prisma[model].create({ data });
  }

  /**
   * Updates a single row by primary key.
   *
   * @param {string}        model - Prisma model name.
   * @param {number|string} id    - Primary key value.
   * @param {Object}        data  - Data to update.
   * @returns {Promise<Object>} The updated row.
   */
  async updateById(model, id, data) {
    return this.prisma[model].update({ where: { id }, data });
  }

  /**
   * Updates all rows matching the where clause.
   *
   * @param {string} model - Prisma model name.
   * @param {Object} where - Prisma where clause.
   * @param {Object} data  - Data to update.
   * @returns {Promise<{count: number}>} Number of affected rows.
   */
  async updateMany(model, where, data) {
    return this.prisma[model].updateMany({ where, data });
  }

  /**
   * Hard-deletes a single row by primary key.
   *
   * @param {string}        model - Prisma model name.
   * @param {number|string} id    - Primary key value.
   * @returns {Promise<Object>} The deleted row.
   */
  async deleteById(model, id) {
    return this.prisma[model].delete({ where: { id } });
  }

  /**
   * Runs `fn` inside a Prisma transaction. Callers pass the transaction
   * client into DAO methods so every read and write shares one transaction.
   *
   * @template T
   * @param {(tx: import('@prisma/client').Prisma.TransactionClient) => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async runInTransaction(fn) {
    return this.prisma.$transaction(fn);
  }
}

export default BaseDao;