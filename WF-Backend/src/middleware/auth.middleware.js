/**
 * middleware/auth.middleware.js
 * Shared auth middleware helpers.
 *
 * checkAccountBlocking — queries the entity's own table and throws a 423
 *   AppError if the account is blocked.  Designed to be called from
 *   controllers (or composed with route handlers) before any OTP logic runs.
 *
 * asyncHandler — thin promise-rejection catcher so async route handlers
 *   don't need their own try/catch.  All caught errors land in the global
 *   error handler (errorHandler.js).
 */

import { AppError, ErrorCodes } from "../utils/AppError.js";
import { AuthDao } from "../dao/AuthDAO.js";

const authDao = new AuthDao();

/**
 * Check whether an entity (bodyguard, security_guard, vendor, client) is blocked.
 * Throws AppError(423, ACCOUNT_BLOCKED) if blocked; resolves silently otherwise.
 *
 * @param {string} entityType - 'bodyguard' | 'security_guard' | 'vendor' | 'client'
 * @param {string} phone      - local phone number (without country code)
 * @param {string} countryCode - e.g. '+91'  (currently unused at DB level but kept for API consistency)
 * @returns {Promise<void>}
 */
export async function checkAccountBlocking(entityType, phone, countryCode) {
  try {
    const user = await authDao.findUserByPhone(entityType, phone);

    if (!user) return; // user doesn't exist yet — nothing to block

    const statusField =
      entityType === "vendor" || entityType === "client"
        ? "status"
        : "approval_status";

    if (user[statusField] === "blocked") {
      throw new AppError(
        423,
        ErrorCodes.ACCOUNT_BLOCKED,
        "Your account has been blocked. Please contact support.",
      );
    }
  } catch (err) {
    console.log(err);
    // Re-throw our own AppErrors; wrap unexpected DB errors as 500
    if (err instanceof AppError) throw err;
    throw new AppError(
      500,
      ErrorCodes.INTERNAL_ERROR,
      "Failed to verify account status",
    );
  }
}

/**
 * Async wrapper for Express route handlers.
 * Catches any unhandled promise rejection and passes it to next().
 *
 * @param {Function} fn - async route handler (req, res, next)
 * @returns {Function}
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default { checkAccountBlocking, asyncHandler };