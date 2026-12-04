import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

/** Credits charged for bodyguard locked browse page 2+ (page 1 is free). */
export const BROWSE_PAGINATION_CREDIT_COST = 1;

const creditProductSchema = z.enum(["bodyguard", "car", "security_guard"]);
const bodyguardCategorySchema = z.enum(["event", "permanent"]);
const unlockEntityTypeSchema = z.enum(["bodyguard"]);

const profileUnlockSpendSchema = z
  .object({
    type: z.literal("profile_unlock"),
    product: z.literal("bodyguard"),
    entity_type: unlockEntityTypeSchema,
    entity_id: z.string().trim().min(1, "entity_id is required"),
    category: bodyguardCategorySchema.optional(),
  })
  .strict();

const browsePaginationSpendSchema = z
  .object({
    type: z.literal("browse_pagination"),
    product: creditProductSchema,
    page: z
      .number({ error: "page must be a number" })
      .int("page must be an integer")
      .min(2, "page must be at least 2 for a paid browse page"),
    category: bodyguardCategorySchema.optional(),
  })
  .strict();

/** Spend credits (wallet debit + ledger). Cost is resolved server-side — no `credits` field. */
export const SpendCreditSchema = z.discriminatedUnion("type", [
  profileUnlockSpendSchema,
  browsePaginationSpendSchema,
]);

export const PurchaseCreditSchema = z.object({
  credits: z
    .number({ error: "credits must be a number" })
    .int("credits must be a whole number")
    .refine((value) => value === 50 || value === 75 || value === 100, {
      error: "Choose a credit pack of 50, 75, or 100",
    }),
});

export const CreditPurchaseIdParamSchema = z
  .object({
    purchaseId: z.string().trim().min(1, "purchaseId is required"),
  })
  .strict();

export const CashfreeOrderIdParamSchema = z
  .object({
    orderId: z.string().trim().min(1, "orderId is required"),
  })
  .strict();

export const SavePaymentSessionSchema = z
  .object({
    payment_session_id: z
      .string()
      .trim()
      .min(1, "payment_session_id is required"),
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

/**
 * @template T
 * @param {import("zod").ZodSchema<T>} schema
 * @param {unknown} params
 * @returns {T}
 */
export function parseParams(schema, params) {
  return parseBody(schema, params);
}
