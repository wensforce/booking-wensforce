import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { env } from "../../config/env.js";
import { sendWhatsAppTemplate } from "../../utils/whatsapp-notification.js";

// ─── ENV ──────────────────────────────────────────────────────────────────────

const MSG91_AUTH_KEY = env.MSG91_AUTH_KEY;
const MSG91_SMS_TEMPLATE_ID = env.MSG91_SMS_TEMPLATE_ID;
const MSG91_SMS_API_URL = env.MSG91_SMS_API_URL;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Asserts a country code was actually passed (e.g. '+91', '+1', '+44').
 * Throws rather than silently defaulting, so OTPs are never sent with the
 * wrong country code by accident.
 */
function assertCountryCode(countryCode) {
  if (
    !countryCode ||
    typeof countryCode !== "string" ||
    !countryCode.startsWith("+")
  ) {
    throw new AppError(
      400,
      ErrorCodes.OTP_SEND_FAILED,
      "A valid country_code (e.g. '+91', '+1') is required.",
    );
  }
}

/**
 * Converts phone + countryCode into MSG91's expected format (no leading +).
 * e.g. ('9876543210', '+91') → '919876543210'
 */
function toMsg91Mobile(phone, countryCode) {
  return `${countryCode.replace("+", "")}${phone}`;
}

// ─── MSG91 SMS (Flow API v5) ──────────────────────────────────────────────────

/**
 * Sends an OTP via MSG91 Flow API.
 * Your SMS template must contain the variable `otp` (e.g. ##otp##).
 *
 * Required env vars:
 *   MSG91_AUTH_KEY          — your MSG91 auth key
 *   MSG91_SMS_TEMPLATE_ID   — the Flow template ID
 *   MSG91_SMS_API_URL       — MSG91 Flow API URL
 *
 * @param {string} phone
 * @param {string} otp
 * @param {string} countryCode  e.g. '+91', '+1', '+44' — required, no default
 * @returns {Promise<{ sent: boolean }>}
 */
export async function sendOtpSms(phone, otp, countryCode) {
  assertCountryCode(countryCode);

  if (env.NODE_ENV === "test") return { sent: true };

  const mobile = toMsg91Mobile(phone, countryCode);

  const body = {
    template_id: MSG91_SMS_TEMPLATE_ID,
    short_url: 0,
    recipients: [
      {
        mobiles: mobile,
        var1: otp, // maps to ##otp## variable in your MSG91 Flow template
        var2: 10,
      },
    ],
  };

  const response = await fetch(MSG91_SMS_API_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      authkey: MSG91_AUTH_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  // MSG91 Flow API returns { type: 'success' | 'error', message }
  if (!response.ok || data.type !== "success") {
    throw new AppError(
      502,
      ErrorCodes.OTP_SEND_FAILED,
      data.message || "Failed to send OTP via SMS. Please try again.",
    );
  }

  return { sent: true };
}

/**
 * Sends the OTP on the DoubleTick template named by `DOUBLETICK_TEMPLATE_NAME`.
 * Uses the same template request as booking confirmations. The template body
 * has one placeholder, filled with the OTP.
 *
 * @param {string} phone
 * @param {string} otp
 * @param {string} countryCode  e.g. '+91', '+1', '+44' — required, no default
 * @returns {Promise<{ sent: boolean }>}
 */
export async function sendOtpWhatsapp(phone, otp, countryCode) {
  assertCountryCode(countryCode);

  if (env.NODE_ENV === "test") return { sent: true };

  const templateName = env.DOUBLETICK_TEMPLATE_NAME;
  if (!templateName) {
    throw new AppError(
      502,
      ErrorCodes.OTP_SEND_FAILED,
      "WhatsApp OTP template is not configured.",
    );
  }

  const result = await sendWhatsAppTemplate({
    to: `${countryCode}${phone}`,
    templateName,
    templateParams: [otp],
  });

  if (!result.success) {
    throw new AppError(
      502,
      ErrorCodes.OTP_SEND_FAILED,
      result.error || "Failed to send OTP via WhatsApp. Please try again.",
    );
  }

  return { sent: true };
}

/**
 * Fires SMS and WhatsApp OTP sends in parallel.
 * If either channel fails the whole call rejects — both channels must succeed.
 *
 * @param {string} phone
 * @param {string} otp
 * @param {string} countryCode  e.g. '+91', '+1', '+44' — required, no default
 * @returns {Promise<{ sent: boolean }>}
 */
export async function sendOtp(phone, otp, countryCode) {
  assertCountryCode(countryCode);

  await Promise.all([
    sendOtpSms(phone, otp, countryCode),
    sendOtpWhatsapp(phone, otp, countryCode),
  ]);
  return { sent: true };
}