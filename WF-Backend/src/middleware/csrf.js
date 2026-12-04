import { env } from "../config/env.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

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
  if (!origin) return next();

  if (env.ALLOWED_ORIGINS.includes(origin)) return next();

  return res.status(403).json({
    success: false,
    message: "Cross-site request blocked",
  });
}
