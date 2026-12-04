import { Router } from "express";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEntityType } from "../../middleware/stageGuard.js";
import {
  getCheckoutDetails,
  getCreditHistory,
  getCreditPackages,
  getCreditUnitPrice,
  getCredits,
  purchaseCredits,
  savePaymentSessionId,
  updateCredits,
  verifyPayment,
} from "./credit.controller.js";

const router = Router();

router.get("/price", asyncHandler(getCreditUnitPrice));
router.get("/packages", asyncHandler(getCreditPackages));

router.use(authenticate, requireEntityType("client"));
router.get("/", asyncHandler(getCredits));

router.put("/", asyncHandler(updateCredits));
router.post("/purchase", asyncHandler(purchaseCredits));
router.get("/history", asyncHandler(getCreditHistory));

/** Cashfree order verify — register before `/:purchaseId` routes. */
router.get(
  "/orders/:orderId/verify",
  asyncHandler(verifyPayment),
);

router.get(
  "/:purchaseId/checkout",
  asyncHandler(getCheckoutDetails),
);

router.post(
  "/:purchaseId/payment-session",
  asyncHandler(savePaymentSessionId),
);

export default router;
