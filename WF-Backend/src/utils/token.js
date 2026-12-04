import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

/**
 * @param {string | undefined} value
 * @param {number} fallbackSeconds
 * @returns {number}
 */
function parseExpirySeconds(value, fallbackSeconds) {
  if (!value) return fallbackSeconds;

  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d+)\s*([smhd]?)$/i);
  if (!match) return fallbackSeconds;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case "m":
      return amount * 60;
    case "h":
      return amount * 3600;
    case "d":
      return amount * 86400;
    case "s":
    default:
      return amount;
  }
}

const ACCESS_TOKEN_EXPIRY = env.ACCESS_TOKEN_EXPIRY || "1h";
const REFRESH_TOKEN_EXPIRY = env.REFRESH_TOKEN_EXPIRY || "30d";

export const ACCESS_TOKEN_EXPIRY_SECONDS = parseExpirySeconds(ACCESS_TOKEN_EXPIRY, 3600);
export const REFRESH_TOKEN_EXPIRY_SECONDS = parseExpirySeconds(
  REFRESH_TOKEN_EXPIRY,
  30 * 24 * 60 * 60,
);
export const REFRESH_TOKEN_MAX_AGE_MS = REFRESH_TOKEN_EXPIRY_SECONDS * 1000;

const ACCESS_TOKEN_SECRET = env.ACCESS_TOKEN_SECRET;
const REFRESH_TOKEN_SECRET = env.REFRESH_TOKEN_SECRET;

if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
  throw new Error(
    "ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET (or JWT_ACCESS_SECRET and JWT_REFRESH_SECRET) must be set",
  );
}

/**
 * @param {object} user
 * @returns {string}
 */
function displayName(user) {
  if (typeof user.name === "string" && user.name.trim()) return user.name.trim();
  const combined = [user.first_name, user.last_name]
    .filter((part) => typeof part === "string" && part.trim())
    .join(" ")
    .trim();
  return combined;
}

/**
 * @param {object} user
 */
function tokenPayload(user) {
  const entityType = user.entity_type;
  const role =
    entityType === "client"
      ? user.role === "admin"
        ? "admin"
        : "client"
      : entityType;

  return {
    userId: user.id,
    role,
    entityType,
    mobileNumber: user.phone ?? "",
    name: displayName(user),
    first_name: typeof user.first_name === "string" ? user.first_name.trim() : "",
    last_name: typeof user.last_name === "string" ? user.last_name.trim() : "",
  };
}

/**
 * Signs a stateless access token and a refresh token.
 * The refresh token includes a unique id so two logins never share one string.
 *
 * @param {object} user
 * @returns {{ accessToken: string, refreshToken: string }}
 */
export function generateAccessAndRefreshTokens(user) {
  const payload = tokenPayload(user);

  const accessToken = jwt.sign(payload, ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS,
  });

  const refreshToken = jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    REFRESH_TOKEN_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY_SECONDS },
  );

  return { accessToken, refreshToken };
}

/**
 * @param {string} token
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_TOKEN_SECRET);
}

/**
 * @param {string} token
 */
export function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_TOKEN_SECRET);
}
