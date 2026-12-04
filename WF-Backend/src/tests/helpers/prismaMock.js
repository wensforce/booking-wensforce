/**
 * @file prismaMock.js
 * @description In-memory Prisma Client mock for Jest tests.
 *
 * Creates a mock that implements the Prisma Client interface backed by
 * plain JavaScript Maps.  All CRUD operations work statefully so
 * integration tests (supertest → controller → service → DAO) can run
 * end-to-end without a real database.
 *
 * Usage:
 *   // In jest.setup.js:
 *   import { createPrismaMock } from './src/tests/helpers/prismaMock.js';
 *   globalThis.__prismaMock = createPrismaMock();
 *
 *   // In test files (for seeding):
 *   const store = globalThis.__prismaMock.__store;
 *   store.seed('bodyguard', [{ phone: '...', ... }]);
 */

// ─── In-memory data store ─────────────────────────────────────────────────────

class PrismaMemoryStore {
  constructor() {
    this.reset();
  }

  /** Wipe all data and reset auto-increment counters. */
  reset() {
    this._data = {};
    this._nextId = {};
  }

  /** Lazily initialise storage for a model the first time it's touched. */
  _ensureModel(model) {
    if (!this._data[model]) {
      this._data[model] = [];
      this._nextId[model] = 1;
    }
  }

  /**
   * Checks whether a row matches a flat Prisma-style `where` clause.
   * Supports simple key === value equality only (sufficient for the auth flow).
   */
  _matchesWhere(row, where) {
    if (!where || Object.keys(where).length === 0) return true;
    return Object.entries(where).every(([key, val]) => row[key] === val);
  }

  // ─── Query operations ───────────────────────────────────────────────────

  findFirst(model, { where } = {}) {
    this._ensureModel(model);
    if (!where) return this._data[model][0] ?? null;
    return this._data[model].find((r) => this._matchesWhere(r, where)) ?? null;
  }

  findUnique(model, args) {
    return this.findFirst(model, args);
  }

  findMany(model, { where, take, skip } = {}) {
    this._ensureModel(model);
    let results = where
      ? this._data[model].filter((r) => this._matchesWhere(r, where))
      : [...this._data[model]];
    if (skip) results = results.slice(skip);
    if (take) results = results.slice(0, take);
    return results;
  }

  // ─── Mutation operations ────────────────────────────────────────────────

  create(model, { data } = {}) {
    this._ensureModel(model);
    const id = data?.id ?? this._nextId[model]++;
    const now = new Date();
    const row = { id, created_at: now, updated_at: now, ...data };
    this._data[model].push(row);
    return { ...row }; // return a copy
  }

  update(model, { where, data } = {}) {
    this._ensureModel(model);
    const row = this.findFirst(model, { where });
    if (!row) return null;
    Object.assign(row, data, { updated_at: new Date() });
    return { ...row };
  }

  updateMany(model, { where, data } = {}) {
    this._ensureModel(model);
    let count = 0;
    for (const row of this._data[model]) {
      if (this._matchesWhere(row, where)) {
        Object.assign(row, data, { updated_at: new Date() });
        count++;
      }
    }
    return { count };
  }

  delete(model, { where } = {}) {
    this._ensureModel(model);
    const idx = this._data[model].findIndex((r) =>
      this._matchesWhere(r, where),
    );
    if (idx === -1) return null;
    return this._data[model].splice(idx, 1)[0];
  }

  deleteMany(model, { where } = {}) {
    this._ensureModel(model);
    const before = this._data[model].length;
    this._data[model] = where
      ? this._data[model].filter((r) => !this._matchesWhere(r, where))
      : [];
    return { count: before - this._data[model].length };
  }

  // ─── Test helpers ───────────────────────────────────────────────────────

  /**
   * Seed helper — bulk-insert pre-built rows into the store.
   * Use in `beforeAll` / `beforeEach` to set up test fixtures.
   *
   * @param {string}        model - Model name (camelCase, e.g. 'bodyguard').
   * @param {Array<Object>} rows  - Row data to insert.
   */
  seed(model, rows) {
    this._ensureModel(model);
    for (const data of rows) {
      const id = data.id ?? this._nextId[model]++;
      if (id >= this._nextId[model]) this._nextId[model] = id + 1;
      this._data[model].push({
        created_at: new Date(),
        updated_at: new Date(),
        ...data,
        id,
      });
    }
  }
}

// ─── Mock Prisma Client factory ───────────────────────────────────────────────

/**
 * Creates a mock Prisma Client backed by an in-memory store.
 *
 * Uses a `Proxy` so any model property access (e.g. `prisma.bodyguard`,
 * `prisma.session`) automatically returns a delegate object with
 * standard Prisma CRUD operations that route to the store.
 *
 * @returns {Object} Mock Prisma Client.  Access `mock.__store` to seed data.
 */
export function createPrismaMock() {
  const store = new PrismaMemoryStore();

  // Cache model delegates so the same property always returns the same object.
  const modelCache = {};

  const mock = new Proxy(
    {
      __store: store,
      $connect: async () => {},
      $disconnect: async () => {},
      $transaction: async (fn) => fn(mock),
    },
    {
      get(target, prop) {
        // Return known top-level properties directly
        if (prop in target) return target[prop];
        // Symbol/internal properties
        if (typeof prop === "symbol") return undefined;

        // Return (or create) a cached model delegate
        if (!modelCache[prop]) {
          modelCache[prop] = {
            findFirst: async (args) => store.findFirst(prop, args),
            findUnique: async (args) => store.findUnique(prop, args),
            findMany: async (args) => store.findMany(prop, args),
            create: async (args) => store.create(prop, args),
            update: async (args) => store.update(prop, args),
            updateMany: async (args) => store.updateMany(prop, args),
            delete: async (args) => store.delete(prop, args),
            deleteMany: async (args) => store.deleteMany(prop, args),
          };
        }
        return modelCache[prop];
      },
    },
  );

  return mock;
}
