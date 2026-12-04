/**
 * @param {unknown} error
 * @returns {string|null}
 */
export function getApiErrorCode(error) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response &&
    error.response.data &&
    typeof error.response.data === "object" &&
    typeof error.response.data.error_code === "string"
  ) {
    return error.response.data.error_code.trim();
  }

  return null;
}

/**
 * True when the request never got an API response (server off, timeout, or no network).
 *
 * @param {unknown} error
 * @returns {boolean}
 */
function isUnreachable(error) {
  if (!error || typeof error !== "object") return false;

  const code = "code" in error ? error.code : null;
  if (
    code === "ERR_NETWORK" ||
    code === "ECONNABORTED" ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT"
  ) {
    return true;
  }

  const hasResponse = "response" in error && error.response;
  if (hasResponse) return false;

  return (
    error instanceof Error &&
    /network error|failed to fetch|network request failed|timeout/i.test(error.message)
  );
}

/**
 * @param {unknown} error
 * @param {string} [fallback="Something went wrong. Please try again."]
 * @returns {string}
 */
export function getApiErrorMessage(
  error,
  fallback = "Something went wrong. Please try again.",
) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response &&
    error.response.data &&
    typeof error.response.data === "object" &&
    typeof error.response.data.message === "string" &&
    error.response.data.message.trim()
  ) {
    return error.response.data.message.trim();
  }

  if (isUnreachable(error)) {
    return "Could not reach the server. Check that the API is running and try again.";
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return fallback;
}
