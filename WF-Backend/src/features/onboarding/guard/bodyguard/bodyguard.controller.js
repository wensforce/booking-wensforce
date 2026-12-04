import * as service from './bodyguard.service.js';
import {
  validate,
  stage0Schema,
  stage1Schema,
  stage2Schema,
  stage3Schema,
  stage4Schema,
  stage5Schema,
  stage6Schema,
  stage7Schema,
  certUploadSchema,
  photoUploadSchema,
  stage9Schema,
} from './bodyguard.validation.js';
import AppError from '../../../../utils/AppError.js';

// ─── Response helper ──────────────────────────────────────────────────────────

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

// ─── Stage handlers ───────────────────────────────────────────────────────────

export const onboardStage0 = async (req, res, next) => {
  try {
    const body   = validate(stage0Schema, req.body);
    const result = await service.stage0(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage1 = async (req, res, next) => {
  try {
    const body   = validate(stage1Schema, req.body);
    const result = await service.stage1(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage2 = async (req, res, next) => {
  try {
    const body   = validate(stage2Schema, req.body);
    const result = await service.stage2(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage3 = async (req, res, next) => {
  try {
    const body   = validate(stage3Schema, req.body);
    const result = await service.stage3(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage4 = async (req, res, next) => {
  try {
    const body   = validate(stage4Schema, req.body);
    const result = await service.stage4(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage5 = async (req, res, next) => {
  try {
    const body   = validate(stage5Schema, req.body);
    const result = await service.stage5(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage6 = async (req, res, next) => {
  try {
    const body   = validate(stage6Schema, req.body);
    const result = await service.stage6(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

export const onboardStage7 = async (req, res, next) => {
  try {
    const body   = validate(stage7Schema, req.body);
    const result = await service.stage7Skills(req.user.entity_id, body);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};

// ─── Stage 7 — certificate upload (multipart/form-data) ──────────────────────

export const uploadCertificate = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Certificate file is required', 400, 'VALIDATION_ERROR');
    }

    const skillId = parseInt(req.params.skill_id, 10);
    if (isNaN(skillId)) {
      throw new AppError('Invalid skill_id param', 400, 'VALIDATION_ERROR');
    }

    // extra_details arrives as a JSON string in multipart
    const body = validate(certUploadSchema, req.body);
    const rawExtra = body.extra_details ?? null;

    const result = await service.uploadCertificate(
      req.user.entity_id,
      skillId,
      req.file,
      rawExtra,
    );

    ok(res, result);
  } catch (err) {
    next(err);
  }
};

// ─── Stage 8 — gallery photo upload (multipart/form-data) ────────────────────

export const uploadPhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Photo file is required', 400, 'VALIDATION_ERROR');
    }

    const body   = validate(photoUploadSchema, req.body);
    const result = await service.uploadPhoto(
      req.user.entity_id,
      req.file,
      body.is_primary,
    );

    ok(res, result);
  } catch (err) {
    next(err);
  }
};

// ─── Stage 9 — profile photo + address (multipart/form-data) ─────────────────
// language_ids may come as repeated form fields → normalize to array first

export const onboardStage9 = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Profile photo is required', 400, 'VALIDATION_ERROR');
    }

    // Normalize language_ids: multer gives a string when only one value is sent
    if (typeof req.body.language_ids === 'string') {
      req.body.language_ids = [req.body.language_ids];
    }

    const body   = validate(stage9Schema, req.body);
    const result = await service.stage9(req.user.entity_id, req.file, body);

    ok(res, result);
  } catch (err) {
    next(err);
  }
};

// ─── GET /bodyguards/profile ──────────────────────────────────────────────────

export const getProfile = async (req, res, next) => {
  try {
    const result = await service.getProfile(req.user.entity_id);
    ok(res, result);
  } catch (err) {
    next(err);
  }
};