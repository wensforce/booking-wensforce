import Toast from "./toast";

/** @type {Record<string, string>} */
export const AUTH_ERROR_TITLES = {
  OTP_RATE_LIMIT: "Too many requests",
  VALIDATION_ERROR: "Invalid request",
  INTERNAL_ERROR: "Server error",
};

/**
 * @param {"success"|"error"} type
 * @param {string} text1
 * @param {string} [text2]
 */
export function showAuthToast(type, text1, text2) {
  Toast.show({ type, text1, text2, position: "top", visibilityTime: 3000 });
}

/**
 * @param {string} errorCode
 * @returns {string}
 */
export function formatAuthErrorTitle(errorCode) {
  if (AUTH_ERROR_TITLES[errorCode]) return AUTH_ERROR_TITLES[errorCode];

  return errorCode
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * @typedef {object} ApiErrorBody
 * @property {boolean} [success]
 * @property {string} [error_code]
 * @property {string} [message]
 * @property {number} [retry_after]
 */

/**
 * @param {unknown} error
 * @returns {{ title: string; message: string }}
 */
export function getAuthErrorMessage(error) {
  const fallback = {
    title: "Error",
    message: "Something went wrong. Please try again.",
  };

  const data =
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response
      ? error.response.data
      : null;

  if (data && typeof data === "object") {
    const body = /** @type {ApiErrorBody} */ (data);
    const title =
      typeof body.error_code === "string"
        ? formatAuthErrorTitle(body.error_code)
        : fallback.title;

    if (typeof body.message === "string" && body.message.trim()) {
      return { title, message: body.message };
    }

    if (body.error_code === "OTP_RATE_LIMIT" && typeof body.retry_after === "number") {
      return {
        title,
        message: `Please wait ${body.retry_after} seconds before requesting another OTP.`,
      };
    }

    return { title, message: fallback.message };
  }

  const code =
    error && typeof error === "object" && "code" in error ? error.code : null;

  if (
    code === "ERR_NETWORK" ||
    code === "ECONNABORTED" ||
    (error instanceof Error && /network error/i.test(error.message))
  ) {
    return {
      title: "Network error",
      message:
        "Could not reach the API from this device. Use the same Wi-Fi as your computer, and make sure the backend listens on 0.0.0.0 (not only localhost).",
    };
  }

  if (error instanceof Error && error.message) {
    return { title: "Error", message: error.message };
  }

  return fallback;
}

/**
 * @param {string} phone
 * @returns {string|null}
 */
export function getPhoneDigits(phone) {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

/**
 * @param {string} phoneDigits
 * @param {string} countryCode
 * @returns {string}
 */
export function maskPhoneForDisplay(phoneDigits, countryCode) {
  const last4 = phoneDigits.slice(-4);
  return `${countryCode} •••••• ${last4}`;
}

/**
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatResendCountdown(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
