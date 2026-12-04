import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

const optionalText = (max) =>
  z.string().trim().max(max).nullable().optional();

export const CatalogEntryIdSchema = z
  .object({
    id: z.string().trim().min(1, "id is required").max(50),
  })
  .strict();

export const UpdateCatalogMediaSchema = z
  .object({
    image_key: optionalText(500),
    image_wide_key: optionalText(500),
    icon: optionalText(100),
    is_active: z.boolean(),
  })
  .strict();

export const CreateCatalogEntrySchema = z
  .object({
    type: z.enum(["category", "sub_category"]),
    parent_id: z.string().trim().min(1, "parent_id is required").max(50),
    name: z.string().trim().min(1, "Name is required").max(100),
    slug: z
      .string()
      .trim()
      .min(1, "Slug is required")
      .max(80)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must be lowercase letters, numbers, and hyphens",
      ),
    description: optionalText(255),
    image_key: optionalText(500),
    image_wide_key: optionalText(500),
    icon: optionalText(100),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    sort_order: z.number().int().min(0).max(100000).optional(),
    is_active: z.boolean().optional(),
  })
  .strict();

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
