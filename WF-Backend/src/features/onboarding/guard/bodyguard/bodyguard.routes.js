import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../../../middleware/authenticate.js";
import {
  stageGuard,
  requireEntityType,
} from "../../../../middleware/stageGuard.js";
import * as ctrl from "./bodyguard.controller.js";
import AppError from "../../../../utils/AppError.js";
import {
  asyncHandler,
  
} from "../../../../middleware/auth.middleware.js";
const router = Router();

// ─── Multer ───────────────────────────────────────────────────────────────────

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const upload = multer({
  storage: multer.memoryStorage(), // keep in memory → pass buffer to Sharp
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) return cb(null, true);
    cb(
      new AppError(
        "Only JPEG, PNG, WebP images and PDFs are allowed",
        400,
        "INVALID_FILE_TYPE",
      ),
    );
  },
});

// ─── Auth + entity-type guard (applied to all routes below) ──────────────────

router.use(authenticate);
router.use(requireEntityType("bodyguard"));

// ─── Onboarding stages ────────────────────────────────────────────────────────

// Stage 0 — armed / unarmed,
router.post(
  "/onboarding/stage/0",
  authenticate,
  stageGuard(0),
  asyncHandler(ctrl.onboardStage0),
);

// Stage 1 — personal details
router.post(
  "/onboarding/stage/1",
  authenticate,
  stageGuard(1),
  asyncHandler(ctrl.onboardStage1),
);

// Stage 2 — physical set 1 (height, weight, chest, biceps, triceps)
router.post(
  "/onboarding/stage/2",
  authenticate,
  stageGuard(2),
  asyncHandler(ctrl.onboardStage2),
);

// Stage 3 — physical set 2 (hairstyle, beard, stomach, shape)
router.post(
  "/onboarding/stage/3",
  authenticate,
  stageGuard(3),
  asyncHandler(ctrl.onboardStage3),
);

// Stage 4 — force regiment / weapons / civilian-NCC-NSS
router.post(
  "/onboarding/stage/4",
  authenticate,
  stageGuard(4),
  asyncHandler(ctrl.onboardStage4),
);

// Stage 5 — previous employer
router.post(
  "/onboarding/stage/5",
  authenticate,
  stageGuard(5),
  asyncHandler(ctrl.onboardStage5),
);

// Stage 6 — job preferences
router.post(
  "/onboarding/stage/6",
  authenticate,
  stageGuard(6),
  asyncHandler(ctrl.onboardStage6),
);

// Stage 7 step 1 — skill selection (JSON body)
router.post(
  "/onboarding/stage/7",
  authenticate,
  stageGuard(7),
  asyncHandler(ctrl.onboardStage7),
);

// Stage 7 step 2 — certificate upload (multipart/form-data)
// field name: 'certificate'  |  body field: extra_details (JSON string)
router.post(
  "/onboarding/stage/7/certificate/:skill_id",
  authenticate,
  stageGuard(7),
  upload.single("certificate"),
  asyncHandler(ctrl.uploadCertificate),
);

// Stage 8 — gallery photo upload (multipart/form-data)
// field name: 'photo'  |  body field: is_primary (boolean)
router.post(
  "/onboarding/stage/8/photo",
  authenticate,
  stageGuard(8),
  upload.single("photo"),
  asyncHandler(ctrl.uploadPhoto),
);

// Stage 9 — profile photo + address (multipart/form-data)
// field name: 'profile_photo'  |  body: all address + language_ids fields
router.post(
  "/onboarding/stage/9",
  authenticate,
  stageGuard(9),
  upload.single("profile_photo"),
  asyncHandler(ctrl.onboardStage9),
);

// ─── Profile ──────────────────────────────────────────────────────────────────

router.get("/profile", asyncHandler(ctrl.getProfile));

export default router;

/*
 * Register in app.js:
 *   import bodyguardRouter from './features/onboarding/guard/bodyguard/bodyguard.routes.js';
 *   app.use('/bodyguards', bodyguardRouter);
 *
 * Final route paths:
 *   POST /bodyguards/onboarding/stage/0
 *   POST /bodyguards/onboarding/stage/1
 *   POST /bodyguards/onboarding/stage/2
 *   POST /bodyguards/onboarding/stage/3
 *   POST /bodyguards/onboarding/stage/4
 *   POST /bodyguards/onboarding/stage/5
 *   POST /bodyguards/onboarding/stage/6
 *   POST /bodyguards/onboarding/stage/7
 *   POST /bodyguards/onboarding/stage/7/certificate/:skill_id
 *   POST /bodyguards/onboarding/stage/8/photo
 *   POST /bodyguards/onboarding/stage/9
 *   GET  /bodyguards/profile
 */
