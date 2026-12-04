export const DRIVING_SKILLS_SLUG = "driving_skills";

// ─── Schema validation ────────────────────────────────────────────────────────

/**
 * Validate extra_details against a skill's certificate_schema.
 *
 * Rules (mirrors API doc §12.5):
 *  - required fields must be present and non-empty
 *  - date fields must parse to a valid date (YYYY-MM-DD)
 *  - number fields must be typeof number
 *  - select / multiselect values must exist in schema.options
 *
 * @param {object|null} schema       skills.certificate_schema — NULL if requires_certificate = false
 * @param {object}      extraDetails Submitted JSON from the request
 * @returns {{ valid: boolean, errors?: string[] }}
 */
export function validateExtraDetails(schema, extraDetails) {
  if (!schema) return { valid: true };

  const errors = [];

  for (const field of schema.fields) {
    const val = extraDetails?.[field.key];
    const isEmpty = val === undefined || val === null || val === "";

    if (field.required && isEmpty) {
      errors.push(`${field.key} is required`);
      continue; // skip further checks for this field
    }

    if (isEmpty) continue; // optional and not provided — fine

    switch (field.type) {
      case "date":
        if (isNaN(Date.parse(val))) {
          errors.push(`${field.key} must be a valid date (YYYY-MM-DD)`);
        }
        break;

      case "number":
        if (typeof val !== "number" || isNaN(val)) {
          errors.push(`${field.key} must be a number`);
        }
        break;

      case "select":
      case "multiselect": {
        const values = Array.isArray(val) ? val : [val];
        const invalid = values.filter((v) => !field.options?.includes(v));
        if (invalid.length) {
          errors.push(
            `${field.key}: invalid option(s) — ${invalid.join(", ")}`,
          );
        }
        break;
      }

      default:
        break;
    }
  }

  return errors.length ? { valid: false, errors } : { valid: true };
}

/**
 * Strip keys from extraDetails that are NOT defined in the schema.
 * Prevents storing arbitrary data in the JSON column.
 *
 * @param {object|null} schema
 * @param {object}      extraDetails
 * @returns {object|null}
 */
export function sanitizeExtraDetails(schema, extraDetails) {
  if (!schema || !extraDetails) return null;
  const allowed = new Set(schema.fields.map((f) => f.key));
  return Object.fromEntries(
    Object.entries(extraDetails).filter(([key]) => allowed.has(key)),
  );
}

// ─── Response builder ─────────────────────────────────────────────────────────

/**
 * Build the pending_certificates array for the stage-7 step-1 response.
 * Shape matches API doc §10.2.
 *
 * @param {Array} pendingSkills  From BodyguardDAO.getPendingCertSkills()
 *                               or SecurityGuardDAO.getPendingCertSkills()
 *                               Shape: [{ skill: { id, name, slug, certificate_schema } }]
 * @returns {Array}
 */
export function buildPendingCertificatesResponse(pendingSkills) {
  return pendingSkills.map(({ skill }) => ({
    skill_id: skill.id,
    skill_name: skill.name,
    certificate_schema: skill.certificate_schema,
  }));
}

// ─── Driving license helper ───────────────────────────────────────────────────

/**
 * Check if a skill is the driving license skill.
 * Driving license cert upload triggers Cashfree DL verification in the service layer.
 *
 * @param {string} slug  skills.slug
 * @returns {boolean}
 */
export function isDrivingSkill(slug) {
  return slug === DRIVING_SKILLS_SLUG;
}
