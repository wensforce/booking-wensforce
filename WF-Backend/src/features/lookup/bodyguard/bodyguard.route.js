import { Router } from "express";
import {
  authenticate,
  authenticateOptional,
} from "../../../middleware/authenticate.js";
import multer from "multer";
import { asyncHandler } from "../../../middleware/auth.middleware.js";
import {
  requireClientRole,
  requireEntityType,
} from "../../../middleware/stageGuard.js";
import * as bodyguardController from "./bodyguard.controller.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

/** GET /guest-bodyguards?category=&sub_category=&type= — all dummy guests, optional filters. */
router.get(
  "/guest-bodyguards",
  asyncHandler(bodyguardController.getAllGuestBodyguards),
);

/** GET /guest-profiles — public dummy catalog (DB + Redis, no auth). */
router.get(
  "/guest-profiles",
  asyncHandler(bodyguardController.getGuestProfiles),
);

/** GET /guest-profiles/:id — public dummy profile by id. */
router.get(
  "/guest-profiles/:id",
  asyncHandler(bodyguardController.getGuestProfile),
);

/** GET /featured-profiles — public home teaser, 6 dummy listings, no auth. */
router.get(
  "/featured-profiles",
  asyncHandler(bodyguardController.getFeaturedGuestProfiles),
);

router.get(
  "/locked-profiles",
  authenticateOptional,
  asyncHandler(bodyguardController.getLockedProfiles),
);

/** GET /cities?product=&sub_category= — cities that have profiles (public). */
router.get("/cities", asyncHandler(bodyguardController.getAvailableCities));

router.get(
  "/unlocked-profiles",
  authenticate,
  requireEntityType("client"),
  asyncHandler(bodyguardController.getUnlockedProfiles),
);

/** GET /admin/filters?catalog=guest|real — distinct city, type, category, and sub-category. */
router.get(
  "/admin/filters",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.getAdminBodyguardFilters),
);

/** GET /admin/bodyguards?q=&name=&id=&city=&type=&category=&sub_category= — all bodyguards, or search and filter. */
router.get(
  "/admin/bodyguards",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.getAdminBodyguardsList),
);

/** POST /admin/:catalog — create one profile. `catalog` is `real` or `dummy`. */
router.post(
  "/admin/:catalog",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.createAdminProfile),
);

/** POST /admin/:catalog/:id/photos/:folder — folder is unblurred, dummy, blurred, or assets. */
router.post(
  "/admin/:catalog/:id/photos/:folder",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  upload.single("photo"),
  asyncHandler(bodyguardController.uploadAdminBodyguardPhoto),
);

/** DELETE /admin/:catalog/:id/photos/:folder — remove that folder's object. `?slot=wide` for catalog wide photos. */
router.delete(
  "/admin/:catalog/:id/photos/:folder",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.deleteAdminBodyguardPhoto),
);

/** DELETE /admin/:catalog/:id — delete one profile. `catalog` is `real` or `dummy`. */
router.delete(
  "/admin/:catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.deleteAdminProfile),
);

/** PATCH /admin/:catalog/:id — edit one profile. `catalog` is `real` or `dummy`. */
router.patch(
  "/admin/:catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(bodyguardController.updateAdminProfile),
);

router.post(
  "/bodyguards/:id/photo",
  upload.single("photo"),
  asyncHandler(bodyguardController.uploadBodyguardPhoto),
);

/** GET /:bodyguardId/unlock-status — has this client unlocked the profile? */
router.get(
  "/:bodyguardId/unlock-status",
  authenticate,
  requireEntityType("client"),
  asyncHandler(bodyguardController.getBodyguardUnlockStatus),
);

router.get(
  "/:bodyguardId/unlocked-profile",
  authenticate,
  requireEntityType("client"),
  asyncHandler(bodyguardController.getUnlockedBodyguardProfile),
);

router.post(
  "/:bodyguardId/unlock",
  authenticate,
  requireEntityType("client"),
  asyncHandler(bodyguardController.unlockProfile),
);

export default router;
