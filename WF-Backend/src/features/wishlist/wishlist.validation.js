import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

const idField = (label) =>
  z.string().trim().min(1, `${label} is required`).max(50, `${label} is too long`);

export const AddWishlistItemSchema = z
  .object({
    product_id: idField("product_id"),
    category_id: idField("category_id").optional(),
    sub_category_id: idField("sub_category_id").optional(),
    type: z.string().trim().min(1).max(30).optional(),
    unit_price: z
      .number()
      .int("unit_price must be a whole number of rupees")
      .nonnegative("unit_price cannot be negative")
      .optional(),
    hours: z.coerce
      .number()
      .int("hours must be a whole number")
      .positive("hours must be at least 1")
      .optional(),
    km: z.coerce
      .number()
      .int("km must be a whole number")
      .positive("km must be at least 1")
      .optional(),
    booking_start: z.coerce.date({
      error: "booking_start is required",
    }),
    booking_end: z.coerce.date({
      error: "booking_end is required",
    }),
    location: z.string().trim().min(1).max(255).optional(),
    pickup_address: z.string().trim().min(3).max(500).optional(),
    drop_address: z.string().trim().min(3).max(500).optional(),
    notes: z.string().trim().min(1).max(500).optional(),
    options: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine(
    (data) => !data.sub_category_id || Boolean(data.category_id),
    {
      message: "category_id is required when sub_category_id is set",
      path: ["category_id"],
    },
  )
  .refine(
    (data) => Boolean(data.location) || Boolean(data.pickup_address),
    {
      message: "location is required",
      path: ["location"],
    },
  )
  .refine(
    (data) =>
      !data.booking_start ||
      !data.booking_end ||
      data.booking_end > data.booking_start,
    {
      message: "booking_end must be after booking_start",
      path: ["booking_end"],
    },
  );

export const UpdateWishlistItemSchema = z
  .object({
    quantity: z.coerce
      .number()
      .int("quantity must be a whole number")
      .min(1, "quantity must be at least 1")
      .max(99, "quantity cannot exceed 99"),
  })
  .strict();

export const WishlistItemIdParamSchema = z
  .object({
    itemId: idField("itemId"),
  })
  .strict();

/**
 * @template T
 * @param {import("zod").ZodSchema<T>} schema
 * @param {unknown} body
 * @returns {T}
 */
export function parseBody(schema, body) {
  const result = schema.safeParse(body ?? {});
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

/**
 * @template T
 * @param {import("zod").ZodSchema<T>} schema
 * @param {unknown} params
 * @returns {T}
 */
export function parseParams(schema, params) {
  return parseBody(schema, params);
}
