import { BodyguardDAO } from "../../../../dao/BodyguardDAO.js";
import { SkillDAO } from "../../../../dao/SkillDAO.js";
import {
  uploadToS3,
  getSignedUrl,
  getSignedUrls,
  deleteFromS3,
  s3Keys,
} from "../shared/s3.service.js";
import {
  validateExtraDetails,
  sanitizeExtraDetails,
  buildPendingCertificatesResponse,
  isDrivingSkill,
} from "../shared/cert.service.js";
import { verifyDrivingLicense } from "../../../../utils/cashfree.service.js";
import AppError from "../../../../utils/AppError.js";
import { mapStomachShape } from "./bodyguard.validation.js";

// ─── Singletons ───────────────────────────────────────────────────────────────

const bodyguardDAO = new BodyguardDAO();
const skillDAO = new SkillDAO();

// Pre-signed URL TTL — 1 hour for profile page
const SIGNED_URL_EXPIRY = 3600;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Replace all S3 keys in a profile object with pre-signed URLs.
 * Collects all keys → batch signs → re-maps back.
 *
 * @param {object} profile  Raw profile from findByIdWithAll()
 * @returns {object}        Profile with signed URLs instead of S3 keys
 */
async function injectSignedUrls(profile) {
  const keyMap = {}; // s3Key → field reference

  if (profile.profile_photo_url) {
    keyMap[profile.profile_photo_url] = true;
  }
  profile.photos?.forEach((p) => {
    keyMap[p.photo_url] = true;
  });
  profile.skills?.forEach((s) => {
    if (s.certificate_url) keyMap[s.certificate_url] = true;
  });

  const keys = Object.keys(keyMap);
  const signed = keys.length
    ? await getSignedUrls(keys, SIGNED_URL_EXPIRY)
    : {};

  return {
    ...profile,
    profile_photo_url: profile.profile_photo_url
      ? (signed[profile.profile_photo_url] ?? null)
      : null,
    photos: profile.photos?.map((p) => ({
      ...p,
      photo_url: signed[p.photo_url] ?? p.photo_url,
    })),
    skills: profile.skills?.map((s) => ({
      ...s,
      certificate_url: s.certificate_url
        ? (signed[s.certificate_url] ?? null)
        : null,
    })),
  };
}

// ─── Stage 0 — armed / unarmed ───────────────────────────────────────────────

/**
 * @param {number}  bodyguardId
 * @param {boolean} isArmed
 */
export async function stage0(bodyguardId, { is_armed }) {
  const updated = await bodyguardDAO.saveStage0(bodyguardId, is_armed);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 1,
  };
}

// ─── Stage 1 — personal details ──────────────────────────────────────────────

export async function stage1(bodyguardId, data) {
  const updated = await bodyguardDAO.saveStage1(bodyguardId, data);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 2,
  };
}

// ─── Stage 2 — physical measurements set 1 ───────────────────────────────────

export async function stage2(bodyguardId, data) {
  const updated = await bodyguardDAO.saveStage2(bodyguardId, data);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 3,
  };
}

// ─── Stage 3 — physical measurements set 2 ───────────────────────────────────
// stomach + shape must be mapped '1'|'2'|'3' → 's1'|'s2'|'s3' (Prisma @map)

export async function stage3(bodyguardId, data) {
  const payload = {
    ...data,
    stomach: mapStomachShape(data.stomach),
    shape: mapStomachShape(data.shape),
  };
  const updated = await bodyguardDAO.saveStage3(bodyguardId, payload);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 4,
  };
}

// ─── Stage 4 — force regiment / weapons / civic details ──────────────────────

export async function stage4(bodyguardId, data) {
  // Fetch is_armed from DB — can't trust client to send it again
  const bodyguard = await bodyguardDAO.findById("bodyguard", bodyguardId);
  if (!bodyguard) throw new AppError("Bodyguard not found", 404, "NOT_FOUND");

  // Enforce: armed guards must select at least one weapon
  if (
    bodyguard.is_armed &&
    (!data.weapon_ids || data.weapon_ids.length === 0)
  ) {
    throw new AppError(
      "Armed bodyguards must select at least one weapon type",
      400,
      "VALIDATION_ERROR",
    );
  }

  // Unarmed: force regiment must be 10 (NA) — soft-enforce via default, not error
  const { weapon_ids = [], ...coreData } = data;

  await bodyguardDAO.saveStage4(bodyguardId, coreData, weapon_ids);

  return { bodyguard_id: bodyguardId, current_stage: 5, next_stage: 5 };
}

// ─── Stage 5 — previous employer ─────────────────────────────────────────────

export async function stage5(bodyguardId, data) {
  // If no previous employer, ensure previous_employer is null not ''
  const payload = {
    has_previous_employer: data.has_previous_employer,
    previous_employer: data.has_previous_employer
      ? data.previous_employer
      : null,
  };
  const updated = await bodyguardDAO.saveStage5(bodyguardId, payload);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 6,
  };
}

// ─── Stage 6 — job preferences ───────────────────────────────────────────────

export async function stage6(bodyguardId, data) {
  const updated = await bodyguardDAO.saveStage6(bodyguardId, data);
  return {
    bodyguard_id: updated.id,
    current_stage: updated.current_stage,
    next_stage: 7,
  };
}

// ─── Stage 7 step 1 — skill selection ────────────────────────────────────────

export async function stage7Skills(bodyguardId, { skill_ids }) {
  // Validate all skill_ids are real active skills
  const skills = await skillDAO.findByIds(skill_ids);
  if (skills.length !== skill_ids.length) {
    throw new AppError(
      "One or more skill IDs are invalid or inactive",
      400,
      "VALIDATION_ERROR",
    );
  }

  // Sync selection (preserves existing cert data for retained skills)
  await bodyguardDAO.syncSkills(bodyguardId, skill_ids);

  // If no selected skill requires a certificate → skip cert step, go to stage 8
  const allDone = await bodyguardDAO.allCertsUploaded(bodyguardId);
  if (allDone) {
    await bodyguardDAO.advanceToStage8(bodyguardId);
    return {
      success: true,
      current_stage: 8,
      pending_certificates: [],
    };
  }

  // Return pending_certificates so frontend can render upload forms
  const pending = await bodyguardDAO.getPendingCertSkills(bodyguardId);
  return {
    success: true,
    current_stage: 7,
    pending_certificates: buildPendingCertificatesResponse(pending),
  };
}

// ─── Stage 7 step 2 — certificate upload for one skill ───────────────────────

/**
 * @param {number} bodyguardId
 * @param {number} skillId
 * @param {Express.Multer.File} file        multer file — buffer + mimetype
 * @param {string|object}       rawExtra    extra_details from multipart body
 */
export async function uploadCertificate(bodyguardId, skillId, file, rawExtra) {
  // ── 1. Fetch skill + schema ──────────────────────────────────────────────
  const skill = await skillDAO.findByIdWithSchema(skillId);
  if (!skill) {
    throw new AppError("Skill not found", 404, "NOT_FOUND");
  }
  if (!skill.requires_certificate) {
    throw new AppError(
      "This skill does not require a certificate",
      400,
      "VALIDATION_ERROR",
    );
  }

  // ── 2. Parse extra_details (comes as JSON string in multipart) ───────────
  let extraDetails = rawExtra;
  if (typeof rawExtra === "string") {
    try {
      extraDetails = JSON.parse(rawExtra);
    } catch {
      throw new AppError(
        "extra_details must be valid JSON",
        400,
        "VALIDATION_ERROR",
      );
    }
  }

  // ── 3. Validate + sanitize extra_details against certificate_schema ───────
  const { valid, errors } = validateExtraDetails(
    skill.certificate_schema,
    extraDetails,
  );
  if (!valid) {
    throw new AppError(
      `Invalid extra_details: ${errors.join("; ")}`,
      400,
      "INVALID_EXTRA_DETAILS",
    );
  }
  const sanitized = sanitizeExtraDetails(
    skill.certificate_schema,
    extraDetails,
  );

  // ── 4. Cashfree DL verification (driving_skills only) ─────────────────────
  if (isDrivingSkill(skill.slug)) {
    const bodyguard = await bodyguardDAO.findById("bodyguard", bodyguardId);

    if (!bodyguard.date_of_birth) {
      throw new AppError(
        "Date of birth is required to verify a driving license. Please update stage 1 first.",
        422,
        "VALIDATION_ERROR",
      );
    }

    const dob = new Date(bodyguard.date_of_birth).toISOString().split("T")[0];

    // Throws AppError if Cashfree rejects the DL
    await verifyDrivingLicense(sanitized.license_number, dob);
  }

  // ── 5. Delete old cert from S3 if guard is re-uploading ───────────────────
  const existingSkill = await bodyguardDAO.prisma.bodyguardSkill.findUnique({
    where: {
      bodyguard_id_skill_id: { bodyguard_id: bodyguardId, skill_id: skillId },
    },
    select: { certificate_url: true },
  });
  if (existingSkill?.certificate_url) {
    await deleteFromS3(existingSkill.certificate_url).catch(() => {
      // Non-blocking — old file orphaned at worst, don't fail the upload
    });
  }

  // ── 6. Upload to S3 (Sharp processes images; PDFs pass through) ───────────
  const keyPrefix = s3Keys.bodyguardCert(bodyguardId, skill.slug);
  const s3Key = await uploadToS3(
    file.buffer,
    file.mimetype,
    keyPrefix,
    "certificate",
  );

  // ── 7. Persist to DB ──────────────────────────────────────────────────────
  const result = await bodyguardDAO.uploadCertificate(
    bodyguardId,
    skillId,
    s3Key,
    sanitized,
  );

  // ── 8. Cert gate — advance to stage 8 if all required certs uploaded ──────
  const allDone = await bodyguardDAO.allCertsUploaded(bodyguardId);
  if (allDone) await bodyguardDAO.advanceToStage8(bodyguardId);

  return {
    skill_id: result.skill.id,
    skill_name: result.skill.name,
    certificate_url: await getSignedUrl(s3Key, SIGNED_URL_EXPIRY),
    extra_details: sanitized,
    certificate_verified: result.certificate_verified,
    stage_advanced: allDone, // frontend can redirect to stage 8 if true
  };
}

// ─── Stage 8 — gallery photo upload ──────────────────────────────────────────

const MAX_PHOTOS = 10;

/**
 * @param {number}                bodyguardId
 * @param {Express.Multer.File}   file
 * @param {boolean}               isPrimary
 */
export async function uploadPhoto(bodyguardId, file, isPrimary) {
  const count = await bodyguardDAO.getPhotoCount(bodyguardId);
  if (count >= MAX_PHOTOS) {
    throw new AppError(
      `Maximum ${MAX_PHOTOS} photos allowed`,
      400,
      "VALIDATION_ERROR",
    );
  }

  const keyPrefix = s3Keys.bodyguardPhoto(bodyguardId);
  const s3Key = await uploadToS3(
    file.buffer,
    file.mimetype,
    keyPrefix,
    "gallery",
  );

  const photo = await bodyguardDAO.addPhoto(bodyguardId, s3Key, isPrimary);

  return {
    photo_id: photo.id,
    photo_url: await getSignedUrl(s3Key, SIGNED_URL_EXPIRY),
    is_primary: photo.is_primary,
    sort_order: photo.sort_order,
  };
}

// ─── Stage 9 — profile photo + address + languages ───────────────────────────

/**
 * @param {number}                bodyguardId
 * @param {Express.Multer.File}   file        Profile photo from multer
 * @param {object}                data        Validated stage9Schema output
 */
export async function stage9(bodyguardId, file, data) {
  // ── 1. Upload profile photo ──────────────────────────────────────────────
  const keyPrefix = s3Keys.bodyguardProfile(bodyguardId);
  const s3Key = await uploadToS3(
    file.buffer,
    file.mimetype,
    keyPrefix,
    "profile",
  );

  // ── 2. Separate language_ids from address data ────────────────────────────
  const { language_ids = [], ...addressData } = data;

  // ── 3. Save address + profile photo S3 key + advance to stage 10 ─────────
  await bodyguardDAO.saveStage9(bodyguardId, {
    ...addressData,
    profile_photo_url: s3Key,
  });

  // ── 4. Sync languages ─────────────────────────────────────────────────────
  if (language_ids.length) {
    await bodyguardDAO.setLanguages(bodyguardId, language_ids);
  }

  return {
    success: true,
    current_stage: 10,
    next_stage: "kyc",
  };
}

// ─── GET /bodyguards/profile ──────────────────────────────────────────────────

export async function getProfile(bodyguardId) {
  const profile = await bodyguardDAO.findByIdWithAll(bodyguardId);
  if (!profile) throw new AppError("Bodyguard not found", 404, "NOT_FOUND");

  return injectSignedUrls(profile);
}
