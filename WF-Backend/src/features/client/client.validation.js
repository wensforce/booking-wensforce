import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

export const SendClientEmailOtpSchema = z
  .object({
    email: z
      .string({ error: "email is required" })
      .trim()
      .email("Invalid email format")
      .max(180),
  })
  .strict();

export const UpdateClientProfileSchema = z
  .object({
    first_name: z.string().trim().min(1).max(80).optional(),
    last_name: z.string().trim().min(1).max(80).optional(),
    profile_photo_url: z
      .union([z.string().trim().url().max(500), z.null()])
      .optional(),
    email: z.string().trim().email().max(180).optional(),
    email_otp: z
      .string()
      .length(6, "email_otp must be 6 digits")
      .regex(/^\d+$/, "email_otp must be numeric")
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.first_name !== undefined ||
      data.last_name !== undefined ||
      data.profile_photo_url !== undefined ||
      data.email !== undefined,
    { message: "At least one profile field must be provided" },
  );

/**
 * @template T
 * @param {import("zod").ZodSchema<T>} schema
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

/** @param {string} email */
export function normalizeClientEmail(email) {
  return email.trim().toLowerCase();
}
