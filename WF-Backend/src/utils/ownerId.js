import { AppError, ErrorCodes } from "./AppError.js";

/**
 * Client id that must scope a wishlist, unlock, credit, or booking read.
 * An empty id must not reach Prisma, where a missing filter would match every row.
 *
 * @param {unknown} clientId
 * @returns {string}
 */
export function requireOwnerId(clientId) {
  if (typeof clientId !== "string" || clientId.trim() === "") {
    throw new AppError(
      401,
      ErrorCodes.UNAUTHORIZED,
      "Authorization token required",
    );
  }
  return clientId;
}
