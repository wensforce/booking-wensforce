/**
 * @file AuthDAO.js
 * @description Data access layer for authentication using Prisma Client.
 *
 * Handles all DB reads and writes needed by the auth flow:
 *   - Looking up users by phone (across bodyguards, security_guards, vendors, clients)
 *   - Creating bare entity rows at OTP-verify time
 *   - Replacing the refreshTokens array stored on the user row
 *
 * Extends BaseDao so common CRUD primitives are inherited.
 *
 * Polymorphic design:
 *   Each user_type maps to its own Prisma model.
 *   ENTITY_MODELS translates the entity_type string to the Prisma model name.
 */

import crypto from 'crypto';
import { BaseDao } from './BaseDAO.js';

/**
 * Maps entity_type values to Prisma Client model property names.
 * Keys match the EntityType enum in the Prisma schema;
 * values are the camelCase property names on the Prisma Client instance.
 *
 * @type {Record<string, string>}
 */
const ENTITY_MODELS = {
  bodyguard: 'bodyguard',
  security_guard: 'securityGuard',
  vendor: 'vendor',
  client: 'client',
};

/** Maps API location fields to each entity table's column names. */
const LOCATION_FIELD_MAP = {
  client: {
    city: 'city',
    state: 'state',
    country: 'country',
    pincode: 'pincode',
  },
  vendor: {
    city: 'current_city',
    state: 'current_state',
    country: 'current_country',
    pincode: 'current_pincode',
  },
  bodyguard: {
    city: 'address_city',
    state: 'address_state',
    country: 'address_country',
    pincode: 'address_pincode',
  },
  security_guard: {
    city: 'address_city',
    state: 'address_state',
    country: 'address_country',
    pincode: 'address_pincode',
  },
};

export class AuthDao extends BaseDao {
  constructor() {
    super();
  }

  // ─── private helpers ──────────────────────────────────────────────────────

  /**
   * Resolves an entity_type string to its Prisma model property name.
   * Throws early with a clear message for unknown types.
   *
   * @param {string} entityType - One of 'bodyguard' | 'security_guard' | 'vendor' | 'client'.
   * @returns {string} The Prisma model property name.
   * @throws {Error} If entityType is not in ENTITY_MODELS.
   */
  #resolveModel(entityType) {
    const model = ENTITY_MODELS[entityType];
    if (!model) throw new Error(`Unknown entity_type: ${entityType}`);
    return model;
  }

  // ─── user methods ─────────────────────────────────────────────────────────

  /**
   * Looks up a user by phone number in the appropriate entity model.
   * Used at the start of the OTP flow to check if the user already exists.
   *
   * @param {string} entityType - 'bodyguard' | 'security_guard' | 'vendor'.
   * @param {string} phone      - Phone number to search for.
   * @returns {Promise<Object|null>} The matching user row, or null.
   */
  async findUserByPhone(entityType, phone) {
    const model = this.#resolveModel(entityType);
    return this.findOne(model, { phone });
  }

  /**
   * Looks up a user by primary key in the appropriate entity model.
   *
   * @param {string} entityType - 'bodyguard' | 'security_guard' | 'vendor' | 'client'.
   * @param {string} entityId   - UUID PK of the entity row.
   * @returns {Promise<Object|null>} The matching user row, or null.
   */
  async findUserById(entityType, entityId) {
    const model = this.#resolveModel(entityType);
    return this.findById(model, entityId);
  }

  /**
   * Persists city, state, country, and pincode on the authenticated user's row.
   * Column names differ per entity table; LOCATION_FIELD_MAP handles the mapping.
   *
   * @param {string} entityType - 'bodyguard' | 'security_guard' | 'vendor' | 'client'.
   * @param {string} entityId   - UUID PK of the entity row.
   * @param {{ city: string, state: string, country: string, pincode: string }} location
   * @returns {Promise<Object>} The updated entity row.
   */
  async updateUserLocation(entityType, entityId, location) {
    const model = this.#resolveModel(entityType);
    const fields = LOCATION_FIELD_MAP[entityType];
    const data = {
      [fields.city]: location.city,
      [fields.state]: location.state,
      [fields.country]: location.country,
      [fields.pincode]: location.pincode,
    };
    return this.updateById(model, entityId, data);
  }

  /**
   * Creates a minimal user row at OTP-verify time.
   *
   * first_name, last_name, and gender are set to placeholder values
   * and overwritten during onboarding stage 1.
   *
   * @param {string} entityType          - 'bodyguard' | 'security_guard' | 'vendor'.
   * @param {{ phone: string, countryCode: string }} payload
   * @returns {Promise<Object>} The newly created user row.
   */
  async createUser(entityType, { phone, countryCode }) {
    const model = this.#resolveModel(entityType);
    const data = {
      id: crypto.randomUUID(),
      phone,
      country_code: countryCode,
      first_name: '', // placeholder — filled during profile/onboarding
      last_name: '',
    };

    if (entityType !== 'client') {
      data.gender = 'male'; // placeholder — filled at onboarding stage 1
      data.current_stage = 1;
    }

    if (entityType === 'vendor') {
      data.vendor_type = 'car_vendor'; // placeholder — filled at onboarding stage 1
    }

    return this.create(model, data);
  }

  /**
   * Stores one login. Other rows for this account stay in place.
   *
   * @param {string} entityType
   * @param {string} entityId
   * @param {string} token
   * @param {Date} expiresAt
   */
  async createRefreshToken(entityType, entityId, token, expiresAt) {
    return this.create("refreshToken", {
      id: crypto.randomUUID(),
      entity_type: entityType,
      entity_id: entityId,
      token,
      expires_at: expiresAt,
    });
  }

  /**
   * Live refresh token for this account.
   *
   * @param {string} entityType
   * @param {string} entityId
   * @param {string} token
   */
  async findActiveRefreshToken(entityType, entityId, token) {
    const row = await this.findOne("refreshToken", {
      entity_type: entityType,
      entity_id: entityId,
      token,
    });
    if (!row || new Date(row.expires_at).getTime() <= Date.now()) return null;
    return row;
  }

  /**
   * Replaces the token on one row. Other logins are not updated.
   *
   * @param {string} id
   * @param {string} token
   * @param {Date} expiresAt
   */
  async replaceRefreshToken(id, token, expiresAt) {
    return this.updateById("refreshToken", id, {
      token,
      expires_at: expiresAt,
    });
  }

  /**
   * Removes one login for this account.
   *
   * @param {string} entityType
   * @param {string} entityId
   * @param {string} token
   */
  async deleteRefreshToken(entityType, entityId, token) {
    return this.prisma.refreshToken.deleteMany({
      where: { entity_type: entityType, entity_id: entityId, token },
    });
  }
}
export default AuthDao;