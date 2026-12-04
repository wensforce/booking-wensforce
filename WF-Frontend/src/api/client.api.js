import api from "./axios";
import { uploadClientProfilePhotoRequest } from "../lib/uploadClientProfilePhoto.js";

/**
 * Logged-in wallet: `{ credit: { client_id, credits } }`. Guests do not call this API.
 *
 * @param {unknown} body
 * @returns {number|null}
 */
export function parseCreditsBalance(body) {
  const credit = /** @type {{ credit?: unknown }} */ (body)?.credit;

  if (credit !== null && credit !== undefined && typeof credit === "object") {
    const amount = Number(/** @type {{ credits?: unknown }} */ (credit).credits);
    return Number.isFinite(amount) ? amount : null;
  }

  if (typeof credit === "number" || typeof credit === "string") {
    const amount = Number(credit);
    return Number.isFinite(amount) ? amount : null;
  }

  return null;
}

/**
 * GET /credits — wallet balance for the logged-in client.
 *
 * @returns {Promise<{ success: boolean; message: string; credit: { client_id: string|null; credits: number } }>}
 */
export const getCredits = async () => {
  const response = await api.get("/credits");
  const data = response.data;
  const credits = parseCreditsBalance(data);

  if (credits === null) {
    return data;
  }

  const raw = data?.credit;
  const credit =
    typeof raw === "object" && raw !== null
      ? { ...raw, credits }
      : { client_id: null, credits };

  return { ...data, credit };
};

/**
 * GET /credits/price — unit price of one credit in INR (rupees).
 *
 * @returns {Promise<{ success: boolean; message: string; price_inr: number }>}
 */
export const getCreditUnitPrice = async () => {
  const response = await api.get("/credits/price");
  return response.data;
};

/**
 * GET /credits/packages — 50, 75, and 100 credit packs with list and first-purchase prices.
 *
 * @returns {Promise<{
 *   success: boolean;
 *   message: string;
 *   discount_percent: number;
 *   packages: Array<{ credits: number; role: string; list_price_inr: number; first_price_inr: number }>;
 * }>}
 */
export const getCreditPackages = async () => {
  const response = await api.get("/credits/packages");
  return response.data;
};

/**
 * GET /credits/history — ledger rows for the logged-in client (newest first).
 *
 * @param {object} [params]
 * @param {number} [params.page=1]
 * @param {number} [params.pageSize=10]
 * @returns {Promise<{
 *   success: boolean;
 *   message: string;
 *   history: Array<{ id: string; credits: number; type: string; product: string; created_at: string }>;
 *   page: number;
 *   pageSize: number;
 *   total: number;
 *   hasMore: boolean;
 * }>}
 */
export const getCreditHistory = async ({ page = 1, pageSize = 10 } = {}) => {
  const response = await api.get("/credits/history", {
    params: { page, pageSize },
  });
  const data = response.data;
  const history = Array.isArray(data?.history) ? data.history : [];

  return {
    ...data,
    history,
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || pageSize,
    total: Number(data?.total) || history.length,
    hasMore: Boolean(data?.hasMore),
  };
};

/**
 * GET /client/profile — returns the logged-in client's profile details.
 *
 * @returns {Promise<{ success: boolean; message: string; profile: { id: string; first_name: string; last_name: string; email: string|null; country_code: string|null; phone: string; city: string|null; state: string|null; country: string|null; pincode: string|null; status: string; role: "admin"|"client" } }>}
 */
export const getClientProfile = async () => {
  const response = await api.get("/client/profile");
  return response.data;
};

/**
 * POST /client/profile/email-otp — OTP for a new email (must not belong to another client).
 *
 * @param {{ email: string }} payload
 * @returns {Promise<{ success: boolean; message: string; expires_in?: number }>}
 */
export const sendProfileEmailOtp = async ({ email }) => {
  const response = await api.post("/client/profile/email-otp", { email });
  return response.data;
};

/**
 * PATCH /client/profile — update name, photo URL, and/or email (email change requires email_otp).
 *
 * @param {{
 *   first_name?: string;
 *   last_name?: string;
 *   profile_photo_url?: string | null;
 *   email?: string;
 *   email_otp?: string;
 * }} payload
 * @returns {Promise<{ success: boolean; message: string; profile: object }>}
 */
export const updateClientProfile = async (payload) => {
  const response = await api.patch("/client/profile", payload);
  return response.data;
};

/**
 * POST /client/profile/photo — multipart upload (`photo` field).
 *
 * @param {{ uri: string; mimeType: string; fileName: string }} picked
 * @returns {Promise<{ success: boolean; message: string; profile: object }>}
 */
export const uploadClientProfilePhoto = async (picked) => {
  return uploadClientProfilePhotoRequest(picked);
};
