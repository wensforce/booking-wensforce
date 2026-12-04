import axios from "axios";
import api from "./axios";
import {
  getFirstZodMessage,
  SaveLocationSchema,
  SendOtpSchema,
  VerifyOtpSchema,
} from "./auth.schemas";
import { nationalPhoneError } from "./phoneNumber";
import {
  extractAccessTokenFromResponse,
  extractRefreshTokenFromResponse,
} from "../lib/extractAccessToken";
import { getDeviceInfo } from "../lib/deviceInfo";
import {
  clearGuestSession,
  clearSwipeTutorialSeen,
  ensureGuestCredits,
  getRefreshToken,
  setRefreshToken,
  setTokens,
} from "../utils/storage";

/** Default role until a user-type picker is added to the UI. */
export const DEFAULT_USER_TYPE = "client";

const DEFAULT_COUNTRY_CODE = "+91";

/**
 * @param {object} params
 * @param {string} params.phone
 * @param {string} [params.countryCode="+91"]
 * @param {"bodyguard"|"security_guard"|"vendor"|"client"} [params.userType="client"]
 * @returns {Promise<object>}
 */
async function buildAuthPayload({
  phone,
  countryCode = DEFAULT_COUNTRY_CODE,
  userType = DEFAULT_USER_TYPE,
}) {
  const device = await getDeviceInfo();

  const nationalNumber = phone.replace(/\D/g, "");
  const phoneError = nationalPhoneError(countryCode, nationalNumber);
  if (phoneError) {
    throw new Error(phoneError);
  }

  return {
    phone: nationalNumber,
    country_code: countryCode,
    user_type: userType,
    device_type: device.device_type,
    device_id: device.device_id,
    device_label: device.device_label,
  };
}

/**
 * Sends a one-time password to the given phone number.
 *
 * Uses the shared Axios instance — Bearer token is attached automatically when
 * present; OTP routes skip the 401 refresh flow.
 *
 * @param {object} params
 * @param {string} params.phone - Local phone number (digits only).
 * @param {string} [params.countryCode="+91"] - E.164 country code including '+'.
 * @param {"bodyguard"|"security_guard"|"vendor"|"client"} [params.userType="client"]
 * @returns {Promise<object>} API response data.
 */
export const sendOtp = async ({
  phone,
  countryCode = DEFAULT_COUNTRY_CODE,
  userType = DEFAULT_USER_TYPE,
}) => {
  const payload = await buildAuthPayload({ phone, countryCode, userType });
  const parsed = SendOtpSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error(getFirstZodMessage(parsed.error));
  }

  const response = await api.post("/auth/send-otp", parsed.data);
  return response.data;
};

/**
 * Verifies the OTP, stores tokens, and returns the API response body.
 *
 * @param {object} params
 * @param {string} params.phone - Local phone number (digits only).
 * @param {string} params.otp - 6-digit verification code.
 * @param {string} [params.countryCode="+91"]
 * @param {"bodyguard"|"security_guard"|"vendor"|"client"} [params.userType="client"]
 * @param {boolean} [params.acceptedTerms=false] - Send true only after the client checks terms.
 * @returns {Promise<object>}
 */
export const verifyOtp = async ({
  phone,
  otp,
  countryCode = DEFAULT_COUNTRY_CODE,
  userType = DEFAULT_USER_TYPE,
  acceptedTerms = false,
}) => {
  const base = await buildAuthPayload({ phone, countryCode, userType });
  const outstandingCredits =
    userType === DEFAULT_USER_TYPE ? await ensureGuestCredits() : undefined;
  const payload = {
    ...base,
    otp: otp.replace(/\D/g, ""),
    ...(outstandingCredits !== undefined
      ? { initial_credits: outstandingCredits }
      : {}),
    ...(acceptedTerms ? { accepted_terms: true } : {}),
  };
  const parsed = VerifyOtpSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error(getFirstZodMessage(parsed.error));
  }

  const response = await api.post("/auth/verify-otp", parsed.data);

  if (response.data?.requires_terms_acceptance) {
    return response.data;
  }

  const accessToken = extractAccessTokenFromResponse(response);
  const refreshToken = extractRefreshTokenFromResponse(response);

  if (!accessToken) {
    throw new Error("Verification succeeded but no access token was returned.");
  }

  await setTokens(accessToken);
  await setRefreshToken(refreshToken);
  await clearGuestSession();
  await clearSwipeTutorialSeen();

  return response.data;
};

/**
 * Saves the user's location. Requires a valid access token (attached by interceptor).
 *
 * @param {object} params
 * @param {string} params.city
 * @param {string} params.state
 * @param {string} params.country
 * @param {string} params.pincode - 6-digit pincode.
 * @returns {Promise<object>} API response data.
 */
export const saveLocation = async ({ city, state, country, pincode }) => {
  const parsed = SaveLocationSchema.safeParse({ city, state, country, pincode });

  if (!parsed.success) {
    throw new Error(getFirstZodMessage(parsed.error));
  }

  const response = await api.put("/auth/location", parsed.data);
  return response.data;
};

/**
 * GET /auth/countries — list of country names for location pickers.
 *
 * @returns {Promise<{ success: boolean; message: string; countries: string[] }>}
 */
export const getCountries = async () => {
  const response = await api.get("/auth/countries");
  return response.data;
};

/**
 * GET /auth/reverse-geocode — server-side Nominatim lookup for web GPS onboarding.
 *
 * @param {object} params
 * @param {number} params.lat
 * @param {number} params.lon
 * @returns {Promise<{ success: boolean; message: string; address: { country: string; state: string; city: string; pincode: string } }>}
 */
export const reverseGeocodeCoordinates = async ({ lat, lon }) => {
  const response = await api.get("/auth/reverse-geocode", {
    params: { lat, lon },
  });
  return response.data;
};

/**
 * GET /auth/states/:country — states for the given country name.
 *
 * @param {string} country
 * @returns {Promise<{ success: boolean; message: string; states: string[] }>}
 */
export const getStates = async (country) => {
  const response = await api.get(`/auth/states/${encodeURIComponent(country)}`);
  return response.data;
};

/**
 * GET /auth/cities/:country/:state — cities for the given country and state.
 *
 * @param {string} country
 * @param {string} state
 * @returns {Promise<{ success: boolean; message: string; cities: string[] }>}
 */
export const getCities = async (country, state) => {
  const response = await api.get(
    `/auth/cities/${encodeURIComponent(country)}/${encodeURIComponent(state)}`,
  );
  return response.data;
};

/**
 * GET /auth/me — restores the signed-in account on web and phone.
 *
 * @returns {Promise<object>}
 */
export const getMe = async () => {
  const response = await api.get("/auth/me");
  return response.data;
};

/**
 * POST /auth/logout — ends this browser or phone only.
 * Clears local auth even when the request fails.
 *
 * @returns {Promise<void>}
 */
export const logout = async () => {
  let refreshToken = await getRefreshToken();
  const body = refreshToken ? { refreshToken } : {};

  try {
    await api.post("/auth/logout", body);
    return;
  } catch (error) {
    const status = error?.response?.status;
    if (status !== 401 || !refreshToken) return;
  }

  const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!baseURL) return;

  const refreshed = await axios.post(
    `${baseURL}/auth/refresh-token`,
    { refreshToken },
    { withCredentials: true, headers: { "Content-Type": "application/json" } },
  );
  const accessToken = extractAccessTokenFromResponse(refreshed);
  refreshToken = extractRefreshTokenFromResponse(refreshed) || refreshToken;
  if (!accessToken) return;

  await axios.post(
    `${baseURL}/auth/logout`,
    { refreshToken },
    {
      withCredentials: true,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
};
