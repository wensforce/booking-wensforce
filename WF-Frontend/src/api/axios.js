import axios from "axios";
import { Platform } from "react-native";
import {
  extractAccessTokenFromResponse,
  extractRefreshTokenFromResponse,
} from "../lib/extractAccessToken";
import { getAccessToken, getRefreshToken, setRefreshToken, setTokens } from "../utils/storage";

/** Base URL for public API requests (must use EXPO_PUBLIC_ prefix in .env). */
const PUBLIC_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

if (!PUBLIC_API_BASE_URL && __DEV__) {
  console.warn(
    "[api] EXPO_PUBLIC_API_BASE_URL is missing — requests will hit the Expo dev server instead of your backend.",
  );
}

/**
 * @param {import("axios").AxiosResponse | { data?: unknown } | undefined} response
 * @returns {Promise<string|null>}
 */
async function persistTokensFromResponse(response) {
  const token = extractAccessTokenFromResponse(response);
  if (token) {
    await setTokens(token);
  }

  const refreshToken = extractRefreshTokenFromResponse(response);
  if (refreshToken) {
    await setRefreshToken(refreshToken);
  }

  return token;
}

/**
 * @param {string | undefined} url
 * @returns {boolean}
 */
function shouldSkipTokenRefresh(url) {
  if (!url) return false;

  return (
    url.includes("/auth/send-otp") ||
    url.includes("/auth/verify-otp") ||
    url.includes("/auth/login") ||
    url.includes("/auth/refresh-token") ||
    url.includes("/auth/logout")
  );
}

/** @returns {Promise<void>} */
async function clearClientAuth() {
  const { clearUser } = await import("../app/store/slices/auth.slice");
  const { default: store } = await import("../app/store/store");
  const { clearTokens } = await import("../utils/storage");

  await clearTokens();
  store.dispatch(clearUser());
}

/**
 * Shared Axios instance for web and phone.
 * Sends the stored access token, and the refresh-token cookie when the platform keeps one.
 */
const api = axios.create({
  baseURL: PUBLIC_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
  withCredentials: true,
  ...(Platform.OS !== "web" ? { adapter: "fetch" } : {}),
});

api.interceptors.request.use(
  async (config) => {
    const token = await getAccessToken();
    const headers = axios.AxiosHeaders.from(config.headers ?? {});

    if (config.data instanceof FormData) {
      headers.delete("Content-Type");
    }

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    config.headers = headers;
    return config;
  },
  (error) => Promise.reject(error),
);

let isRefreshing = false;
/** @type {Array<{ resolve: (token: string) => void; reject: (error: unknown) => void }>} */
let failedQueue = [];

/**
 * @param {unknown} error
 * @param {string|null} token
 */
function processQueue(error, token = null) {
  failedQueue.forEach((prom) => {
    if (error || !token) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

/**
 * Asks the server for a new access token for this browser or phone only.
 *
 * @returns {Promise<string>}
 */
async function refreshAccessToken() {
  const refreshToken = await getRefreshToken();

  const response = await axios.post(
    `${PUBLIC_API_BASE_URL}/auth/refresh-token`,
    refreshToken ? { refreshToken } : {},
    {
      timeout: 15000,
      withCredentials: true,
      headers: { "Content-Type": "application/json" },
      ...(Platform.OS !== "web" ? { adapter: "fetch" } : {}),
    },
  );

  const newAccessToken = await persistTokensFromResponse(response);
  if (!newAccessToken) {
    throw new Error("Refresh response did not include an access token.");
  }

  return newAccessToken;
}

api.interceptors.response.use(
  async (response) => {
    await persistTokensFromResponse(response);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (
      !originalRequest ||
      error.response?.status !== 401 ||
      shouldSkipTokenRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      await clearClientAuth();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((token) => {
          const retryHeaders = axios.AxiosHeaders.from(originalRequest.headers ?? {});
          retryHeaders.set("Authorization", `Bearer ${token}`);
          originalRequest.headers = retryHeaders;
          return api(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const newAccessToken = await refreshAccessToken();
      api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
      processQueue(null, newAccessToken);

      const retryHeaders = axios.AxiosHeaders.from(originalRequest.headers ?? {});
      retryHeaders.set("Authorization", `Bearer ${newAccessToken}`);
      originalRequest.headers = retryHeaders;
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      await clearClientAuth();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

/**
 * Multipart POST via native `fetch`.
 *
 * @param {string} path
 * @param {FormData} formData
 * @param {{ timeout?: number, _retried?: boolean }} [options]
 * @returns {Promise<unknown>}
 */
export async function postMultipart(path, formData, options = {}) {
  const { timeout = 60000, _retried = false } = options;
  const baseURL = PUBLIC_API_BASE_URL;
  if (!baseURL) {
    throw new Error("EXPO_PUBLIC_API_BASE_URL is not configured.");
  }

  const token = await getAccessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(`${baseURL}${path}`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: formData,
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    /** @type {unknown} */
    let data;
    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { message: text };
    }

    if (!response.ok) {
      if (response.status === 401 && !_retried) {
        try {
          await refreshAccessToken();
          return postMultipart(path, formData, { timeout, _retried: true });
        } catch {
          await clearClientAuth();
        }
      } else if (response.status === 401) {
        await clearClientAuth();
      }

      const body =
        data && typeof data === "object"
          ? /** @type {Record<string, unknown>} */ (data)
          : {};
      const message =
        typeof body.message === "string" && body.message.trim()
          ? body.message.trim()
          : "Upload failed";
      const error = new Error(message);
      error.response = { status: response.status, data: body };
      throw error;
    }

    return data;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      const timeoutError = new Error("Upload timed out. Please try again.");
      timeoutError.code = "ECONNABORTED";
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export default api;
