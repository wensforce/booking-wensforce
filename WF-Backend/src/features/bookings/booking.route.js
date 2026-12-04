import { Router } from "express";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireClientRole, requireEntityType } from "../../middleware/stageGuard.js";
import * as bookingController from "./booking.controller.js";

const router = Router();

router.get("/advance-rate", asyncHandler(bookingController.getBookingAdvanceRate));

router.use(authenticate, requireEntityType("client"));

router.post("/", asyncHandler(bookingController.createBooking));
router.get("/", asyncHandler(bookingController.listBookings));
router.get("/client", asyncHandler(bookingController.listBookingsForClient));

router.get(
  "/admin",
  requireClientRole("admin"),
  asyncHandler(bookingController.listAdminBookings),
);
router.get(
  "/admin/:bookingId",
  requireClientRole("admin"),
  asyncHandler(bookingController.getAdminBooking),
);

/** Cashfree order verify — register before `/:bookingId` routes. */
router.get(
  "/orders/:orderId/verify",
  asyncHandler(bookingController.verifyPayment),
);

router.get(
  "/:bookingId/invoice",
  asyncHandler(bookingController.getBookingInvoice),
);

router.get(
  "/:bookingId/checkout",
  asyncHandler(bookingController.getCheckoutDetails),
);

router.post(
  "/:bookingId/payment-session",
  asyncHandler(bookingController.savePaymentSessionId),
);

router.post(
  "/:bookingId/cancel",
  asyncHandler(bookingController.cancelBooking),
);

router.get("/:bookingId", asyncHandler(bookingController.getBookingById));

export default router;
