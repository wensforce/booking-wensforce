/**
 * Bearer access-token guard.
 * A revoked refresh token does not end an access token early.
 */

import { verifyAccessToken } from "../utils/token.js";
import { AppError, ErrorCodes } from "../utils/AppError.js";

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function readName(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * @param {import("jsonwebtoken").JwtPayload | string} payload
 */
function toRequestUser(payload) {
  if (!payload || typeof payload === "string") return null;

  const entityType = payload.entityType;
  const userId = payload.userId;
  if (typeof entityType !== "string" || typeof userId !== "string") return null;

  return {
    userId,
    role: payload.role ?? null,
    mobileNumber: payload.mobileNumber ?? null,
    name: payload.name ?? null,
    first_name: readName(payload.first_name),
    last_name: readName(payload.last_name),
    entityType,
    entity_id: userId,
    entity_type: entityType,
  };
}

/**
 * @param {import("express").Request} req
 * @returns {string|null}
 */
function readBearer(req) {
  const authHeader = req.headers.authorization ?? "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function authenticate(req, res, next) {
  const accessToken = readBearer(req);
  if (!accessToken) {
    return next(new AppError(401, ErrorCodes.UNAUTHORIZED, "Authorization token required"));
  }

  try {
    const payload = verifyAccessToken(accessToken);
    const user = toRequestUser(payload);
    if (!user) {
      return next(new AppError(401, ErrorCodes.UNAUTHORIZED, "Invalid token"));
    }
    req.user = user;
    return next();
  } catch (err) {
    const message = err?.name === "TokenExpiredError" ? "Token has expired" : "Invalid token";
    return next(new AppError(401, ErrorCodes.UNAUTHORIZED, message));
  }
}

/**
 * Attaches req.user when a valid access token is present.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function authenticateOptional(req, res, next) {
  const accessToken = readBearer(req);
  if (!accessToken) return next();

  try {
    const user = toRequestUser(verifyAccessToken(accessToken));
    if (user) req.user = user;
  } catch {
    // Expired or invalid access tokens do not block public reads.
  }

  return next();
}

export default authenticate;
