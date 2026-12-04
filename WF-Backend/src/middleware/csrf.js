import { env } from "../config/env.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * `https://host` for this request, including the public host a proxy forwarded.
 *
 * @param {import("express").Request} req
 * @returns {string}
 */
function requestOrigin(req) {
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = forwardedHost || req.get("host");
  const proto = (forwardedProto || req.protocol || "http").replace(/:$/, "");
  if (!host) return "";

  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return "";
  }
}

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
}

/**
 * Listed origins, plus the origin of this request itself.
 * Production serves the web app and the API on one host, so that host is
 * allowed even when it is not in ALLOWED_ORIGINS.
 *
 * @param {string | undefined} origin
 * @param {import("express").Request} req
 * @returns {boolean}
 */
export function isAllowedOrigin(origin, req) {
  if (!origin) return true;

  const incoming = normalizeOrigin(origin);
  if (!incoming) return false;

  if (env.ALLOWED_ORIGINS.some((allowed) => normalizeOrigin(allowed) === incoming)) {
    return true;
  }

  return incoming === requestOrigin(req);
}

/**
 * Blocks browser mutations from an origin this API did not allow.
 * Native apps omit Origin, so those requests continue.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export function rejectCrossSiteMutation(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (isAllowedOrigin(origin, req)) return next();

  return res.status(403).json({
    success: false,
    message: "Cross-site request blocked",
  });
}
