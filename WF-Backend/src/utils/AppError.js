/**
 * AppError.js
 * Centralized error handler for the entire application
 * Ensures consistent error response format across all endpoints
 */

export class AppError extends Error {
  constructor(statusCode, errorCode, message, details = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.message = message;
    this.details = details;
    this.retryAfter = details.retry_after || null;

    // Capture stack trace for debugging
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Convert AppError to response JSON format
   * @returns {object} Response body
   */
  toJSON() {
    const response = {
      success: false,
      error_code: this.errorCode,
      message: this.message,
    };

    // Add details if they exist and aren't empty
    if (this.details && Object.keys(this.details).length > 0) {
      const { retry_after, ...otherDetails } = this.details;
      if (Object.keys(otherDetails).length > 0) {
        response.details = otherDetails;
      }
      if (retry_after !== undefined) {
        response.retry_after = retry_after;
      }
    }

    return response;
  }
}

/**
 * Error type constants for consistency
 */
export const ErrorCodes = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  ACCOUNT_BLOCKED: "ACCOUNT_BLOCKED",
  OTP_INVALID: "OTP_INVALID",
  OTP_RATE_LIMIT: "OTP_RATE_LIMIT",
  OTP_SEND_FAILED: "OTP_SEND_FAILED",
  OTP_EXPIRED: "OTP_EXPIRED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
};

export default AppError;
