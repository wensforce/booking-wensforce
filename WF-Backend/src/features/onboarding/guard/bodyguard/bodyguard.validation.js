import { z } from "zod";

// ─── Enum values (mirrors schema.prisma) ─────────────────────────────────────

const GENDERS = /** @type {const} */ (["male", "female"]);
const TRICEPS = /** @type {const} */ (["yes", "no", "na"]);
const HAIRSTYLES = /** @type {const} */ ([
  "buzz_cut",
  "fauji_crew_cut",
  "ivy_league",
  "flat_top",
  "comb_over",
  "tapper_fade",
  "side_part",
  "caesar_cut",
  "bald",
  "classic_groomed",
]);
const BEARD_STYLES = /** @type {const} */ ([
  "french_beard",
  "clean_shaved",
  "clean_shaved_moustache",
  "sikh_kesh",
  "tapered_beard",
  "ducktail_beard",
  "classic_trimmed",
]);
const JOB_TYPES = /** @type {const} */ (["permanent", "temporary"]);
const YES_NO = /** @type {const} */ (["yes", "no"]);

// StomachShape @map("1"|"2"|"3") — frontend sends '1','2','3'
// Service maps these → Prisma enum values 's1','s2','s3' before write
const STOMACH_VALS = /** @type {const} */ (["1", "2", "3"]);

// ─── Reusable field definitions ───────────────────────────────────────────────

const pincode = z
  .string()
  .regex(/^\d{6}$/, { message: "must be a 6-digit pincode" });

const positiveInt = z.number().int().positive();

// ─── Stage schemas ────────────────────────────────────────────────────────────

/**
 * Stage 0 — armed / unarmed selection
 * POST /bodyguards/onboarding/stage/0
 */
export const stage0Schema = z.object({
  is_armed: z.boolean(),
});

/**
 * Stage 1 — personal details
 * POST /bodyguards/onboarding/stage/1
 */
export const stage1Schema = z.object({
  first_name: z.string().trim().min(2).max(80),
  last_name: z.string().trim().min(2).max(80),
  email: z.string().email().max(180).nullish().or(z.literal("")).optional(),
  gender: z.enum(GENDERS),
  date_of_birth: z
    .string()
    .datetime({ offset: true })
    .refine((v) => new Date(v) <= new Date(), {
      message: "date_of_birth must not be in the future",
    })
    .nullish()
    .optional(),
  is_convicted: z.boolean(),
  referred_by: z.string().max(200).nullish().optional(),
});

/**
 * Stage 2 — physical measurements set 1
 * POST /bodyguards/onboarding/stage/2
 * (height, weight, chest, biceps, triceps — bodyguard-only fields)
 */
export const stage2Schema = z.object({
  height_feet: z.number().int().min(3).max(8),
  height_inches: z.number().int().min(0).max(11),
  weight_kg: z.number().min(30).max(250),
  chest_inches: z.number().min(20).max(80),
  biceps_inches: z.number().min(5).max(30),
  triceps: z.enum(TRICEPS),
});

/**
 * Stage 3 — physical measurements set 2
 * POST /bodyguards/onboarding/stage/3
 * (hairstyle, beard — bodyguard has both; security guard only has beard)
 */
export const stage3Schema = z.object({
  hairstyle: z.enum(HAIRSTYLES),
  beard_style: z.enum(BEARD_STYLES),
  stomach: z.enum(STOMACH_VALS),
  shape: z.enum(STOMACH_VALS),
});

/**
 * Stage 4 — force regiment / weapons / civic details
 * POST /bodyguards/onboarding/stage/4
 *
 * weapon_ids validated as optional array here.
 * Service enforces "required + non-empty if is_armed = true" from DB value.
 */
export const stage4Schema = z.object({
  force_regiment_id: positiveInt,
  weapon_ids: z.array(positiveInt).default([]),
  civilian: z.enum(YES_NO),
  ncc: z.enum(YES_NO),
  nss: z.enum(YES_NO),
});

/**
 * Stage 5 — previous employer
 * POST /bodyguards/onboarding/stage/5
 */
export const stage5Schema = z
  .object({
    has_previous_employer: z.boolean(),
    previous_employer: z.string().max(200).nullish().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.has_previous_employer && !data.previous_employer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["previous_employer"],
        message:
          '"previous_employer" is required when "has_previous_employer" is true',
      });
    }
  });

/**
 * Stage 6 — job preferences
 * POST /bodyguards/onboarding/stage/6
 */
export const stage6Schema = z.object({
  job_type: z.enum(JOB_TYPES),
  available_from: z.string().datetime({ offset: true }),
});

/**
 * Stage 7 step 1 — skill selection
 * POST /bodyguards/onboarding/stage/7
 */
export const stage7Schema = z.object({
  skill_ids: z.array(positiveInt).min(1),
});

/**
 * Stage 7 step 2 — certificate extra_details
 * POST /bodyguards/onboarding/stage/7/certificate/:skill_id
 *
 * The file is handled by multer.
 * extra_details comes in as a JSON string in multipart — parse before validating.
 * Full schema validation happens in cert.service.validateExtraDetails() against
 * skills.certificate_schema, since the shape differs per skill.
 */
export const certUploadSchema = z.object({
  extra_details: z
    .union([z.record(z.unknown()), z.string()])
    .nullish()
    .optional(),
});

/**
 * Stage 8 — gallery photo metadata
 * POST /bodyguards/onboarding/stage/8/photo
 *
 * The photo file is handled by multer (req.file).
 * This validates the accompanying body field only.
 */
export const photoUploadSchema = z.object({
  is_primary: z.boolean().default(false),
});

/**
 * Stage 9 — profile photo + address
 * POST /bodyguards/onboarding/stage/9  (multipart/form-data)
 *
 * Profile photo file handled by multer (req.file).
 * This validates the JSON body fields.
 */
export const stage9Schema = z.object({
  // ── Current address (required)
  address_line1: z.string().max(255),
  address_line2: z.string().max(255).nullish().optional(),
  address_city: z.string().max(100),
  address_state: z.string().max(100),
  address_country: z.string().max(80).default("India"),
  address_pincode: pincode,

  // ── Permanent address (optional — defaults to current if omitted)
  permanent_address_line1: z.string().max(255).nullish().optional(),
  permanent_address_line2: z.string().max(255).nullish().optional(),
  permanent_city: z.string().max(100).nullish().optional(),
  permanent_state: z.string().max(100).nullish().optional(),
  permanent_country: z.string().max(80).default("India"),
  permanent_pincode: pincode.nullish().optional(),

  // ── Preferred work location
  preferred_city: z.string().max(100).nullish().optional(),
  preferred_state: z.string().max(100).nullish().optional(),
  preferred_latitude: z.number().min(-90).max(90).nullish().optional(),
  preferred_longitude: z.number().min(-180).max(180).nullish().optional(),

  // ── Languages spoken (synced via BodyguardDAO.setLanguages)
  language_ids: z.array(positiveInt).default([]),
});

// ─── Validation runner ────────────────────────────────────────────────────────

/**
 * Validate a request body against a Zod schema.
 * Throws a structured AppError-compatible object on failure.
 *
 * @template {z.ZodTypeAny} T
 * @param {T}      schema  Zod schema
 * @param {unknown} body   req.body
 * @returns {z.infer<T>}   Validated + coerced value
 */
export function validate(schema, body) {
  const result = schema.safeParse(body);

  if (!result.success) {
    const { fieldErrors, formErrors } = result.error.flatten();

    // Flatten into the same shape as the old Joi runner
    const details = result.error.errors.map((issue) => ({
      field: issue.path.join("."),
      constraint: issue.code,
      message: issue.message,
    }));

    const allMessages = [
      ...formErrors,
      ...Object.entries(fieldErrors).flatMap(([field, msgs]) =>
        (msgs ?? []).map((m) => `"${field}" ${m}`),
      ),
    ];

    const err = new Error(allMessages.join("; ") || "Validation error");
    err.statusCode = 400;
    err.errorCode = "VALIDATION_ERROR";
    err.details = details;
    throw err;
  }

  return result.data;
}

// ─── Stomach shape mapper ─────────────────────────────────────────────────────
// Prisma StomachShape enum uses s1/s2/s3 but @map("1"/"2"/"3").
// Frontend sends '1','2','3' → convert before writing to Prisma.

const STOMACH_MAP = { 1: "s1", 2: "s2", 3: "s3" };

export const mapStomachShape = (val) => STOMACH_MAP[String(val)] ?? val;
