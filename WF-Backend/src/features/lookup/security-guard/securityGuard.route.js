import { Router } from "express";
import { authenticate } from "../../../middleware/authenticate.js";
import { asyncHandler } from "../../../middleware/auth.middleware.js";
import {
  requireClientRole,
  requireEntityType,
} from "../../../middleware/stageGuard.js";
import * as securityGuardController from "./securityGuard.controller.js";

const router = Router();

/** GET /security-guards/admin — every security guard for an admin. */
router.get(
  "/admin",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(securityGuardController.listAdminSecurityGuards),
);

export default router;
