/**
 * middleware/errorHandler.js
 * Centralised 4-argument Express error handler.
 *
 * All errors in the app reach here via next(err).  The handler converts
 * AppError instances (our own domain errors) and generic Node/Express
 * errors into the unified API response envelope:
 *
 *   { success: false, error_code, message, [details], [retry_after] }
 *
 * Wire it up LAST in app.js — after all routes and the 404 handler.
 */

import { AppError, ErrorCodes } from "../utils/AppError.js";
import { env } from "../config/env.js";

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  // ── Domain / application errors ────────────────────────────────────────────
  if (err instanceof AppError) {
    const response = err.toJSON();
    const status = err.statusCode ?? 500;

    // RFC 7231 §7.1.3 — set Retry-After header on rate-limit responses
    if (status === 429 && err.retryAfter) {
      res.set("Retry-After", String(err.retryAfter));
    }

    if (
      env.NODE_ENV !== "production" &&
      env.NODE_ENV !== "test"
    ) {
      console.error(`[AppError] ${err.errorCode} (${status}): ${err.message}`);
    }

    return res.status(status).json(response);
  }

  // ── Unexpected / framework errors ──────────────────────────────────────────
  const status = err.statusCode ?? err.status ?? 500;
  const errorCode = err.errorCode ?? ErrorCodes.INTERNAL_ERROR;
  const message =
    env.NODE_ENV === "production"
      ? "An unexpected error occurred. Please try again later."
      : (err.message ?? "Internal server error");

  // Always log the error to the console so it's visible during testing
  console.error("\n========== ERROR START ==========");
  console.error("[UnhandledError]", err);
  if (err.stack) console.error(err.stack);
  console.error("========== ERROR END ==========\n");

  return res.status(status).json({
    success: false,
    error_code: errorCode,
    message,
  });
}

export default errorHandler;