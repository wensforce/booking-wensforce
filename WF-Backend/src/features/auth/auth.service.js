import axios from "axios";
import { AuthDao } from "../../dao/AuthDAO.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import {
  generateAccessAndRefreshTokens,
  REFRESH_TOKEN_MAX_AGE_MS,
  verifyRefreshToken,
} from "../../utils/token.js";

const authDao = new AuthDao();

/**
 * Finds the entity by phone within its own table, or creates a bare row on
 * first login (stage 1 onboarding fills in the rest right after).
 * @returns {Promise<import('./auth.types.js').AuthUser>}
 */
/**
 * Looks up an entity by phone without creating a row.
 * @param {import('./auth.types.js').EntityType} entityType
 * @param {string} phone
 * @returns {Promise<object|null>}
 */
export async function findUserByPhone(entityType, phone) {
  return authDao.findUserByPhone(entityType, phone);
}

/**
 * @param {import('./auth.types.js').EntityType} entityType
 * @param {string} entityId
 */
export async function findUserById(entityType, entityId) {
  return authDao.findUserById(entityType, entityId);
}

export async function createOrFetchUser(entityType, { phone, countryCode }) {

  const existing = await authDao.findUserByPhone(entityType, phone);
  if (existing) {
    return { ...existing, entity_type: entityType, is_new_user: false };
  }
  const created = await authDao.createUser(entityType, { phone, countryCode });
  return { ...created, entity_type: entityType, is_new_user: true };
}

/**
 * Saves the authenticated user's location (city, state, country, pincode).
 *
 * For `client` users the values are stored on the `clients` table columns
 * `city`, `state`, `country`, and `pincode`. Supply-side entities map to
 * their respective address/current-address columns.
 *
 * @param {import('./auth.types.js').EntityType} entityType
 * @param {string} entityId
 * @param {import('./auth.types.js').LocationPayload} location
 * @returns {Promise<import('./auth.types.js').SavedLocation>}
 */
export async function saveUserLocation(entityType, entityId, location) {
  const user = await authDao.findUserById(entityType, entityId);
  if (!user) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "User not found");
  }

  await authDao.updateUserLocation(entityType, entityId, location);

  return {
    city: location.city,
    state: location.state,
    country: location.country,
    pincode: location.pincode,
  };
}

/**
 * Inserts one refresh-token row. Other browsers and phones stay logged in.
 *
 * @param {object} user
 * @returns {Promise<{ accessToken: string, refreshToken: string }>}
 */
export async function issueLoginTokens(user) {
  const issued = generateAccessAndRefreshTokens(user);
  await authDao.createRefreshToken(
    user.entity_type,
    user.id,
    issued.refreshToken,
    new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
  );
  return issued;
}

/**
 * Replaces only the presented refresh token. Every other session stays.
 *
 * @param {string} presented
 * @returns {Promise<{ accessToken: string, refreshToken: string }>}
 */
export async function rotateRefreshToken(presented) {
  /** @type {import("jsonwebtoken").JwtPayload} */
  let payload;
  try {
    payload = verifyRefreshToken(presented);
  } catch {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token is invalid or expired");
  }

  const entityType = payload.entityType;
  const userId = payload.userId;
  if (typeof entityType !== "string" || typeof userId !== "string") {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token is invalid or expired");
  }

  const user = await authDao.findUserById(entityType, userId);
  if (!user) {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token is invalid or expired");
  }

  const current = await authDao.findActiveRefreshToken(entityType, userId, presented);
  if (!current) {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token is invalid or expired");
  }

  const issued = generateAccessAndRefreshTokens({ ...user, entity_type: entityType });
  await authDao.replaceRefreshToken(
    current.id,
    issued.refreshToken,
    new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
  );
  return issued;
}

/**
 * Drops one refresh token from this account. Other sessions stay.
 *
 * @param {string} entityType
 * @param {string} entityId
 * @param {string} presented
 */
export async function revokeRefreshToken(entityType, entityId, presented) {
  await authDao.deleteRefreshToken(entityType, entityId, presented);
}

export async function createLead(phone, countryCode) {
  if (process.env.NODE_ENV === "test") {
    return { skipped: true };
  }

  const zoho_create_lead_key = process.env.ZOHO_CREATE_LEAD_KEY;

  const res = await axios.post(
    `https://flow.zoho.in/60039089548/flow/webhook/incoming?zapikey=${zoho_create_lead_key}&isdebug=false`,
    null,
    { params: { phone, countryCode,event_type: "create_lead" } }
  );
  return res.data;
}