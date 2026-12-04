import { ResponseStore } from "../../utils/responseStore.js";
import { resolveSignedUrl } from "../../utils/s3/s3.service.js";

const UNBLURRED_BODYGUARD_PREFIX = "Bodyguards/Unblurred/";
const DUMMY_UNBLURRED_PREFIX = "dummy/";

/**
 * @param {string} key
 * @returns {boolean}
 */
function isValidObjectKey(key) {
  if (!key || key.length > 500) {
    return false;
  }

  if (key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    return false;
  }

  return true;
}

/**
 * @param {string} key
 * @returns {boolean}
 */
function requiresAuthForImageKey(key) {
  return key.startsWith(UNBLURRED_BODYGUARD_PREFIX) || key.startsWith(DUMMY_UNBLURRED_PREFIX);
}

/**
 * Catalog keys contain `/`. Android's fetch stack rewrites `%2F` in query
 * strings, so clients send the key in the JSON body. GET `?key=` still works.
 *
 * @param {import("express").Request} req
 * @returns {string}
 */
export function imageKeyFromRequest(req) {
  const bodyKey =
    req.body && typeof req.body === "object" && typeof req.body.key === "string"
      ? req.body.key
      : "";
  const queryKey = typeof req.query.key === "string" ? req.query.key : "";
  let value = (bodyKey || queryKey).trim();

  for (let i = 0; i < 2; i += 1) {
    if (!/%[0-9A-Fa-f]{2}/.test(value)) break;
    try {
      const decoded = decodeURIComponent(value.replace(/\+/g, " "));
      if (decoded === value) break;
      value = decoded;
    } catch {
      break;
    }
  }

  return value;
}

/**
 * POST /s3/image-url  { key }
 * GET  /s3/image-url?key=
 * Resolves private-bucket S3 object keys to presigned GET URLs.
 * Most keys are public on this API; unblurred bodyguard photos require Bearer auth.
 */
export async function getImageUrl(req, res, next) {
  try {
    const trimmedKey = imageKeyFromRequest(req);

    if (!trimmedKey) {
      return ResponseStore.badRequest(res, { message: "key is required" });
    }

    if (!isValidObjectKey(trimmedKey)) {
      return ResponseStore.badRequest(res, { message: "key is invalid" });
    }

    if (requiresAuthForImageKey(trimmedKey) && !req.user) {
      return ResponseStore.unauthorized(res);
    }

    const url = await resolveSignedUrl(trimmedKey);

    return ResponseStore.ok(res, { key: trimmedKey, url });
  } catch (error) {
    next(error);
  }
}
