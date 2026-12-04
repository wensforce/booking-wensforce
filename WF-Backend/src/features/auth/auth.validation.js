import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { nationalPhoneError } from "./phoneNumber.js";

/**
 * E.164 country code: starts with +, followed by 1–4 digits.
 * Rejects: missing +, letters, too many digits (e.g. '+12345').
 */
const countryCodeRegex = /^\+\d{1,4}$/;

/** Digits only. Length and leading digits are checked with the country code. */
const phoneRegex = /^[0-9]{4,15}$/;

/**
 * @param {import("zod").ZodTypeAny} schema
 */
function withNationalPhone(schema) {
  return schema.superRefine((data, ctx) => {
    if (typeof data?.country_code !== "string" || typeof data?.phone !== "string") {
      return;
    }

    const message = nationalPhoneError(data.country_code, data.phone);
    if (!message) return;

    ctx.addIssue({
      code: "custom",
      path: ["phone"],
      message,
    });
  });
}

// ─── Request schemas ───────────────────────────────────────────────────────────

export const SendOtpSchema = withNationalPhone(z.object({
  phone: z
    .string()
    .regex(phoneRegex, "Enter a valid phone number"),
  country_code: z
    .string()
    .regex(
      countryCodeRegex,
      "country_code must start with '+' followed by 1-4 digits",
    ),
  user_type: z.enum(["bodyguard", "security_guard", "vendor","client"]),
  device_type: z.enum(["android", "ios", "web"]),
  device_id: z.string().max(200),
  device_label: z.string().max(100),
}));

export const VerifyOtpSchema = withNationalPhone(z.object({
  phone: z.string().regex(phoneRegex, "Enter a valid phone number"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits"),
  user_type: z.enum(["bodyguard", "security_guard", "vendor", "client"]),
  country_code: z
    .string()
    .regex(
      countryCodeRegex,
      "country_code must start with '+' followed by 1-4 digits",
    ),
  device_type: z.enum(["android", "ios", "web"]),
  device_id: z.string().max(200),
  device_label: z.string().max(100),
  initial_credits: z
    .number()
    .int("initial_credits must be a whole number")
    .min(0, "initial_credits cannot be negative")
    .optional(),
  /** Required as `true` before a new client row is created. */
  accepted_terms: z.boolean().optional(),
}));

export const ReverseGeocodeQuerySchema = z.object({
  lat: z.coerce
    .number({ error: "lat must be a number" })
    .min(-90, "lat must be between -90 and 90")
    .max(90, "lat must be between -90 and 90"),
  lon: z.coerce
    .number({ error: "lon must be a number" })
    .min(-180, "lon must be between -180 and 180")
    .max(180, "lon must be between -180 and 180"),
});

export const SaveLocationSchema = z.object({
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "pincode must be a 6-digit number"),
});

// ─── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parses `body` against `schema`, throwing a 400 AppError on failure.
 * Matches the API error envelope: { success, error_code, message, details }.
 *
 * @template T
 * @param {import('zod').ZodSchema<T>} schema
 * @param {unknown} body
 * @returns {T}
 */
export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      firstIssue?.message ?? "Invalid request body",
      {
        field: firstIssue?.path?.join("."),
        issues: result.error.issues,
      },
    );
  }
  return result.data;
}