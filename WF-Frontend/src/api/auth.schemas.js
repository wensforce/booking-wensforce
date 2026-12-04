import { z } from "zod";
import { nationalPhoneError } from "./phoneNumber";

const countryCodeRegex = /^\+\d{1,4}$/;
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

/** @typedef {"bodyguard"|"security_guard"|"vendor"|"client"} UserType */
export const UserTypeSchema = z.enum([
  "bodyguard",
  "security_guard",
  "vendor",
  "client",
]);

export const DeviceTypeSchema = z.enum(["android", "ios", "web"]);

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
  user_type: UserTypeSchema,
  device_type: DeviceTypeSchema,
  device_id: z.string().max(200),
  device_label: z.string().max(100),
}));

export const VerifyOtpSchema = withNationalPhone(z.object({
  phone: z.string().regex(phoneRegex, "Enter a valid phone number"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits"),
  user_type: UserTypeSchema,
  country_code: z
    .string()
    .regex(
      countryCodeRegex,
      "country_code must start with '+' followed by 1-4 digits",
    ),
  device_type: DeviceTypeSchema,
  device_id: z.string().max(200),
  device_label: z.string().max(100),
  initial_credits: z.number().int().nonnegative().optional(),
  accepted_terms: z.boolean().optional(),
}));

export const SaveLocationSchema = z.object({
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "pincode must be a 6-digit number"),
});

/**
 * @param {import("zod").ZodError} error
 * @returns {string}
 */
export function getFirstZodMessage(error) {
  return error.issues[0]?.message ?? "Invalid request";
}
