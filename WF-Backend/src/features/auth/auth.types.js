/**
 * Shared JSDoc typedefs for the auth feature. No runtime exports — import the
 * types in other files like:
 *   /** @param {import('./auth.types.js').AuthUser} user *\/
 *
 * Field names intentionally mirror the DB columns (snake_case) since these
 * objects are mostly DAO rows passed straight through the service layer.
 */

/**
 * @typedef {'bodyguard' | 'security_guard' | 'vendor' | 'client'} EntityType
 * Matches the `entity_type` enum used by sessions and KYC, and selects which physical table
 * (bodyguards / security_guards / vendors / clients) a phone number belongs to.
 */

/**
 * @typedef {Object} AuthUser
 * @property {string} id              - UUID PK in the entity's own table.
 * @property {EntityType} entity_type - Which table this row lives in.
 * @property {string} phone           - Local mobile number (no country code).
 * @property {string} country_code    - e.g. '+91'.
 * @property {number} [current_stage] - Onboarding progress (supply-side only).
 * @property {boolean} is_new_user    - true if this row was just created by verify-otp.
 */

/**
 * @typedef {Object} TokenPair
 * @property {string} accessToken
 */

/**
 * @typedef {Object} OtpPayload
 * @property {string} phone
 * @property {string} otp
 * @property {EntityType} [user_type]
 * @property {string} [country_code]
 */

/**
 * @typedef {Object} LocationPayload
 * @property {string} city
 * @property {string} state
 * @property {string} country
 * @property {string} pincode
 */

/**
 * @typedef {Object} SavedLocation
 * @property {string} city
 * @property {string} state
 * @property {string} country
 * @property {string} pincode
 */

export {};