/**
 * @param {unknown} value
 * @returns {value is string}
 */
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * @param {unknown} headers
 * @param {string} name
 * @returns {string|null}
 */
function readResponseHeader(headers, name) {
  if (!headers || typeof headers !== "object") return null;

  const lowerName = name.toLowerCase();

  if (typeof /** @type {{ get?: (key: string) => unknown }} */ (headers).get === "function") {
    const value =
      /** @type {{ get: (key: string) => unknown }} */ (headers).get(name) ??
      /** @type {{ get: (key: string) => unknown }} */ (headers).get(lowerName);

    return isNonEmptyString(value) ? value.trim() : null;
  }

  const record = /** @type {Record<string, unknown>} */ (headers);
  const value =
    record[name] ?? record[lowerName] ?? record[name.toUpperCase()];

  return isNonEmptyString(value) ? value.trim() : null;
}

/**
 * Reads an access token from an Axios/fetch-style response (headers or JSON body).
 *
 * @param {import("axios").AxiosResponse | { headers?: unknown; data?: unknown } | undefined} response
 * @returns {string|null}
 */
export function extractAccessTokenFromResponse(response) {
  const headers = response?.headers ?? {};
  const rotatedToken = readResponseHeader(headers, "x-new-access-token");

  if (rotatedToken) return rotatedToken;

  let data = response?.data;

  if (typeof data === "string" && data.trim().startsWith("{")) {
    try {
      data = JSON.parse(data);
    } catch {
      data = response?.data;
    }
  }

  if (data && typeof data === "object") {
    const body = /** @type {Record<string, unknown>} */ (data);
    const nested =
      body.data && typeof body.data === "object"
        ? /** @type {Record<string, unknown>} */ (body.data)
        : null;

    const candidates = [
      body.access_token,
      body.accessToken,
      nested?.access_token,
      nested?.accessToken,
    ];

    for (const candidate of candidates) {
      if (isNonEmptyString(candidate)) return candidate.trim();
    }
  }

  const authHeader = readResponseHeader(headers, "authorization");

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  const headerToken = readResponseHeader(headers, "x-access-token");
  if (headerToken) return headerToken;

  return null;
}

/**
 * @param {import("axios").AxiosResponse | { headers?: unknown; data?: unknown } | undefined} response
 * @returns {string|null}
 */
export function extractRefreshTokenFromResponse(response) {
  let data = response?.data;

  if (typeof data === "string" && data.trim().startsWith("{")) {
    try {
      data = JSON.parse(data);
    } catch {
      data = response?.data;
    }
  }

  if (!data || typeof data !== "object") return null;

  const body = /** @type {Record<string, unknown>} */ (data);
  const nested =
    body.data && typeof body.data === "object"
      ? /** @type {Record<string, unknown>} */ (body.data)
      : null;

  const candidates = [body.refreshToken, body.refresh_token, nested?.refreshToken, nested?.refresh_token];
  for (const candidate of candidates) {
    if (isNonEmptyString(candidate)) return candidate.trim();
  }

  return null;
}
