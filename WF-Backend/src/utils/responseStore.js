export const ResponseDefinitions = {
  // 2xx Success Responses
  SUCCESS: { statusCode: 200, message: "Success" },
  OTP_SENT: { statusCode: 200, message: "OTP sent successfully" },
  CREATE_USER_SUCCESS: { statusCode: 201, message: "User created successfully" },
  TERMS_ACCEPTANCE_REQUIRED: {
    statusCode: 200,
    message: "Please accept the terms and conditions to create your account.",
  },
  VERIFY_SUCCESS: { statusCode: 200, message: "Verification successful" },
  LOGOUT_SUCCESS: { statusCode: 200, message: "Logged out successfully" },
  LOGOUT_ALL_SUCCESS: {
    statusCode: 200,
    message: "Logged out from all devices successfully",
  },
  HANDLE_ENTITY_TYPE: {
    statusCode: 200,
    message: "Entity type handled successfully",
  },
  LOCATION_SAVED: {
    statusCode: 200,
    message: "Location saved successfully",
  },
  CREATED: { statusCode: 201, message: "Created successfully" },

  // 4xx Client Error Responses
  BAD_REQUEST: {
    statusCode: 400,
    errorCode: "BAD_REQUEST",
    message: "Bad request",
  },
  UNAUTHORIZED: {
    statusCode: 401,
    errorCode: "UNAUTHORIZED",
    message: "Unauthorized access",
  },
  FORBIDDEN: {
    statusCode: 403,
    errorCode: "FORBIDDEN",
    message: "Forbidden access",
  },
  NOT_FOUND: {
    statusCode: 404,
    errorCode: "NOT_FOUND",
    message: "Resource not found",
  },
  CONFLICT: {
    statusCode: 409,
    errorCode: "CONFLICT",
    message: "Conflict detected",
  },
  VALIDATION_ERROR: {
    statusCode: 400,
    errorCode: "VALIDATION_ERROR",
    message: "Validation error",
  },
  ACCOUNT_BLOCKED: {
    statusCode: 423,
    errorCode: "ACCOUNT_BLOCKED",
    message: "Account blocked",
  },
  TOO_MANY_REQUESTS: {
    statusCode: 429,
    errorCode: "RATE_LIMIT_EXCEEDED",
    message: "Too many requests",
  },

  // 5xx Server Error Responses
  INTERNAL_ERROR: {
    statusCode: 500,
    errorCode: "INTERNAL_ERROR",
    message: "Internal server error",
  },
};

/**
 * Sanitizes response data to recursively remove token expiry properties.
 * This guarantees no token expiry details are leaked in responses.
 */
function sanitize(data) {
  if (data instanceof Date) return data;
  if (!data || typeof data !== "object") return data;

  const copy = Array.isArray(data) ? [...data] : { ...data };

  // If the object contains token properties, delete their expiry times
  if ("access_token" in copy || "refresh_token" in copy) {
    const keysToOmit = [
      "expires_in",
      "refresh_expires_in",
      "expiresIn",
      "refreshExpiresIn",
    ];
    for (const key of keysToOmit) {
      delete copy[key];
    }
  }

  // Recursively sanitize nested objects/arrays
  for (const k in copy) {
    if (copy[k] instanceof Date) continue;
    if (copy[k] && typeof copy[k] === "object") {
      copy[k] = sanitize(copy[k]);
    }
  }

  return copy;
}

/**
 * Centralized response dispatcher.
 * Automatically wraps payloads in standard envelope, handles formatting,
 * and strips token expiry times.
 */
export function sendResponse(res, definition, data = {}) {
  const { statusCode, message, errorCode } = definition;
  const sanitized = sanitize(data);

  if (statusCode >= 200 && statusCode < 300) {
    return res.status(statusCode).json({
      success: true,
      message,
      ...sanitized,
    });
  }

  // For error responses
  const response = {
    success: false,
    error_code: errorCode || "ERROR",
    message,
  };

  if (Object.keys(sanitized).length > 0) {
    response.details = sanitized;
  }

  return res.status(statusCode).json(response);
}

export const ResponseStore = {
  definitions: ResponseDefinitions,
  send: sendResponse,

  // Direct helper short-hands
  ok: (res, data = {}) => sendResponse(res, ResponseDefinitions.SUCCESS, data),
  otpSent: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.OTP_SENT, data),
  createUserSuccess: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.CREATE_USER_SUCCESS, data),
  termsAcceptanceRequired: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.TERMS_ACCEPTANCE_REQUIRED, data),
  verifySuccess: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.VERIFY_SUCCESS, data),
  logoutSuccess: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.LOGOUT_SUCCESS, data),
  logoutAllSuccess: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.LOGOUT_ALL_SUCCESS, data),
  locationSaved: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.LOCATION_SAVED, data),
  created: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.CREATED, data),
  entityTypeSuccess: (res, data = {}) =>
    sendResponse(res, ResponseDefinitions.HANDLE_ENTITY_TYPE, data),
  badRequest: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.BAD_REQUEST, details),
  unauthorized: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.UNAUTHORIZED, details),
  forbidden: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.FORBIDDEN, details),
  notFound: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.NOT_FOUND, details),
  conflict: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.CONFLICT, details),
  validationError: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.VALIDATION_ERROR, details),
  accountBlocked: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.ACCOUNT_BLOCKED, details),
  tooManyRequests: (res, details = {}) =>
    sendResponse(res, ResponseDefinitions.TOO_MANY_REQUESTS, details),
};

export default ResponseStore;
