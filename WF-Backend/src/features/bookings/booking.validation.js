import { z } from "zod";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

/** Matches Prisma `EntityType` values allowed on `Booking.entity_type`. */
const BOOKABLE_ENTITY_TYPES = ["bodyguard", "security_guard", "car"];
const CAR_PACKAGE_KEY = /^\d+hr_\d+km$/;

export const CreateBookingSchema = z
  .object({
    entity_type: z.enum(BOOKABLE_ENTITY_TYPES, {
      errorMap: () => ({
        message: `entity_type must be one of: ${BOOKABLE_ENTITY_TYPES.join(", ")}`,
      }),
    }),
    entity_id: z.string().trim().min(1, "entity_id is required"),

    currency: z.string().trim().length(3).default("INR"),

    /**
     * Whole INR per day, before GST. Required for bodyguard bookings.
     * The server multiplies by `days`, takes the advance from utility
     * `booking_percentage`, then adds the product's CGST + SGST or IGST.
     * Car bookings ignore this and use `Car.pricing` as the pre-GST package price.
     */
    amount: z
      .number()
      .int("amount must be a whole number of rupees")
      .positive("amount must be a positive integer (INR)")
      .optional(),

    /** Whole hours only (matches Prisma `Int?`). */
    hours: z.coerce
      .number({ error: "hours must be a number" })
      .int("hours must be a whole number")
      .positive("hours must be at least 1")
      .optional(),

    /** Car package key, e.g. "8hr_80km". */
    package_key: z
      .string()
      .trim()
      .regex(CAR_PACKAGE_KEY, "package_key must look like 8hr_80km")
      .optional(),

    pickup_address: z.string().trim().min(3).max(500).optional(),
    drop_address: z.string().trim().min(3).max(500).optional(),

    first_name: z.string().trim().min(1, "First name is required").max(80),
    last_name: z.string().trim().min(1, "Last name is required").max(80),

    booking_start: z.coerce.date().optional(),
    booking_end: z.coerce.date().optional(),

    /** How many days the selected package is repeated. */
    days: z.coerce
      .number({ error: "days must be a number" })
      .int("days must be a whole number")
      .min(1, "days must be at least 1")
      .max(90, "days cannot exceed 90")
      .default(1),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.entity_type === "car") {
      if (!data.package_key) {
        ctx.addIssue({
          code: "custom",
          path: ["package_key"],
          message: "package_key is required for a car booking",
        });
      }
      if (!data.pickup_address) {
        ctx.addIssue({
          code: "custom",
          path: ["pickup_address"],
          message: "pickup_address is required for a car booking",
        });
      }
      if (!data.drop_address) {
        ctx.addIssue({
          code: "custom",
          path: ["drop_address"],
          message: "drop_address is required for a car booking",
        });
      }
      return;
    }

    if (!Number.isInteger(data.amount) || data.amount <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: "amount is required",
      });
    }
  })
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

export const BookingIdParamSchema = z
  .object({
    bookingId: z.string().trim().min(1, "bookingId is required"),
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

const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
];

const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

/**
 * @param {unknown} value
 * @returns {unknown}
 */
function emptyToUndefined(value) {
  if (value == null) return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  if (value === "all") return undefined;
  return value;
}

export const AdminListBookingsQuerySchema = z
  .object({
    page: z.preprocess(
      (value) => (value === "" || value == null ? 1 : value),
      z.coerce.number().int().min(1).default(1),
    ),
    limit: z.preprocess(
      (value) => (value === "" || value == null ? 6 : value),
      z.coerce.number().int().min(1).max(50).default(6),
    ),
    booking_id: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    invoice_no: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    id: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  })
  .strict();

export const ListBookingsQuerySchema = z
  .object({
    page: z.preprocess(
      (value) => (value === "" || value == null ? 1 : value),
      z.coerce.number().int().min(1).default(1),
    ),
    limit: z.preprocess(
      (value) => (value === "" || value == null ? 6 : value),
      z.coerce.number().int().min(1).max(50).default(6),
    ),
    search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    entity_type: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    status: z.preprocess(emptyToUndefined, z.enum(BOOKING_STATUSES).optional()),
    payment_status: z.preprocess(
      emptyToUndefined,
      z.enum(PAYMENT_STATUSES).optional(),
    ),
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

/**
 * @template T
 * @param {import("zod").ZodSchema<T>} schema
 * @param {unknown} query
 * @returns {T}
 */
export function parseQuery(schema, query) {
  return parseBody(schema, query);
}
