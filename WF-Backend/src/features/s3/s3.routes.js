import { Router } from "express";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";
import { getImageUrl, imageKeyFromRequest } from "./s3.controller.js";

const router = Router();

const UNBLURRED_BODYGUARD_PREFIX = "Bodyguards/Unblurred/";
const DUMMY_UNBLURRED_PREFIX = "dummy/";

/**
 * Unblurred bodyguard photos, including dummy-catalog photos, require client auth.
 */
function authenticateForProtectedImageKeys(req, res, next) {
  const key = imageKeyFromRequest(req);
  if (key.startsWith(UNBLURRED_BODYGUARD_PREFIX) || key.startsWith(DUMMY_UNBLURRED_PREFIX)) {
    return authenticate(req, res, next);
  }
  return next();
}

router.post(
  "/image-url",
  authenticateForProtectedImageKeys,
  asyncHandler(getImageUrl),
);

router.get(
  "/image-url",
  authenticateForProtectedImageKeys,
  asyncHandler(getImageUrl),
);

export default router;
