/**
 * Shared JSDoc typedefs for the credits feature.
 */

/**
 * @typedef {Object} ClientCredit
 * @property {string} id
 * @property {string} client_id
 * @property {number} credits
 * @property {Date} created_at
 * @property {Date} updated_at
 */

/**
 * @typedef {Object} CreditSummary
 * @property {string} client_id
 * @property {number} credits
 * @property {boolean} first_purchase
 */

/**
 * @typedef {Object} CreditPurchaseResult
 * @property {string} client_id
 * @property {number} credits_purchased
 * @property {number} balance
 */

export {};
