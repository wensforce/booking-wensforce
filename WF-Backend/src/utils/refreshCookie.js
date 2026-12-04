import { env } from "../config/env.js";
import { REFRESH_TOKEN_MAX_AGE_MS } from "./token.js";

export const REFRESH_COOKIE_NAME = "refreshToken";

/**
 * @param {import("express").Request} req
 * @returns {string|null}
 */
function readCookie(req) {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== "string" || cookieHeader.length === 0) return null;

  const prefix = `${REFRESH_COOKIE_NAME}=`;
  const part = cookieHeader
    .split(";")
    .map((piece) => piece.trim())
    .find((piece) => piece.startsWith(prefix));

  if (!part) return null;

  try {
    const value = decodeURIComponent(part.slice(prefix.length));
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Refresh credential for this browser or phone.
 * Web sends the httpOnly cookie. Phone cannot store that cookie, so it sends
 * the same token in the JSON body. When both arrive, the body is the token
 * this client stored, which keeps web and phone on one path.
 *
 * @param {import("express").Request} req
 * @returns {string|null}
 */
export function readRefreshToken(req) {
  const body = req.body?.refreshToken;
  if (typeof body === "string" && body.trim()) return body.trim();
  return readCookie(req);
}

/**
 * @param {import("express").Response} res
 * @param {string} refreshToken
 */
export function setRefreshCookie(res, refreshToken) {
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(REFRESH_TOKEN_MAX_AGE_MS / 1000)}`,
  ];

  if (env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  res.append("Set-Cookie", parts.join("; "));
}

/**
 * @param {import("express").Response} res
 */
export function clearRefreshCookie(res) {
  const parts = [
    `${REFRESH_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];

  if (env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  res.append("Set-Cookie", parts.join("; "));
}
