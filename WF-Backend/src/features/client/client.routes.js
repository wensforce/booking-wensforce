import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEntityType } from "../../middleware/stageGuard.js";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import {
  getClientProfile,
  sendProfileEmailOtp,
  updateClientProfile,
  uploadClientProfilePhoto,
} from "./client.controller.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.use(authenticate, requireEntityType("client"));

router.get("/profile", asyncHandler(getClientProfile));
router.post("/profile/email-otp", asyncHandler(sendProfileEmailOtp));
router.post(
  "/profile/photo",
  upload.single("photo"),
  asyncHandler(uploadClientProfilePhoto),
);
router.patch("/profile", asyncHandler(updateClientProfile));

export default router;
