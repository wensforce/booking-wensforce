import { ResponseStore } from "../../utils/responseStore.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import {
  getClientProfile,
  updateClientProfile,
} from "../client/client.service.js";
import * as bookingService from "./booking.service.js";
import {
  BookingIdParamSchema,
  CashfreeOrderIdParamSchema,
  CreateBookingSchema,
  AdminListBookingsQuerySchema,
  ListBookingsQuerySchema,
  SavePaymentSessionSchema,
  parseBody,
  parseParams,
  parseQuery,
} from "./booking.validation.js";
import { sendBookingConfirmationMessages } from "./bookingConfirmation.js";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readName(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Writes first and last name onto the client when the access token does not
 * already carry both. Existing profile names are left as they are.
 *
 * @param {object} user
 * @param {{ first_name: string, last_name: string }} payload
 */
async function saveClientNameIfMissing(user, payload) {
  if (readName(user?.first_name) && readName(user?.last_name)) return;

  const profile = await getClientProfile(user.entity_id);
  const dbFirst = readName(profile?.first_name);
  const dbLast = readName(profile?.last_name);
  if (dbFirst && dbLast) return;

  /** @type {{ first_name?: string, last_name?: string }} */
  const update = {};
  if (!dbFirst) update.first_name = readName(payload.first_name);
  if (!dbLast) update.last_name = readName(payload.last_name);

  if (!update.first_name && !update.last_name) return;
  if ((!dbFirst && !update.first_name) || (!dbLast && !update.last_name)) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "First name and last name are required",
    );
  }

  await updateClientProfile(user.entity_id, update);
}

/**
 * GET /api/v1/bookings/advance-rate
 * Public. Percentage of the booking charge collected now.
 */
export async function getBookingAdvanceRate(_req, res, next) {
  try {
    const booking_percentage = await bookingService.getBookingPercentage();
    return ResponseStore.ok(res, { booking_percentage });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/bookings
 */
export async function createBooking(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const payload = parseBody(CreateBookingSchema, req.body);
    await saveClientNameIfMissing(req.user, payload);
    const booking = await bookingService.createBooking(clientId, payload);
    return ResponseStore.created(res, { booking });
  } catch (err) {
    
    next(err);
  }
}

/**
 * GET /api/v1/bookings
 */
export async function listBookings(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const query = parseQuery(ListBookingsQuerySchema, req.query);
    const result = await bookingService.listBookingsForClient(clientId, query);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/admin
 * Admin. Every booking, filtered by booking_id, invoice_no, and row id.
 */
export async function listAdminBookings(req, res, next) {
  try {
    const query = parseQuery(AdminListBookingsQuerySchema, req.query);
    const result = await bookingService.listBookingsForAdmin(query);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/admin/:bookingId
 * Admin. Full booking, with the client's id and phone from the clients table.
 */
export async function getAdminBooking(req, res, next) {
  try {
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const booking = await bookingService.getBookingForAdmin(bookingId);
    return ResponseStore.ok(res, { booking });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/:bookingId
 */
export async function getBookingById(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const booking = await bookingService.getBookingForClient(
      clientId,
      bookingId,
    );
    return ResponseStore.ok(res, { booking });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/bookings/:bookingId/cancel
 */
export async function cancelBooking(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const booking = await bookingService.cancelBookingForClient(
      clientId,
      bookingId,
    );
    return ResponseStore.ok(res, { booking });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/:bookingId/invoice
 * Presigned PDF for a booking that already has an invoice number.
 * The owner can download their own. An admin can download any.
 */
export async function getBookingInvoice(req, res, next) {
  try {
    const { entity_id: clientId, role } = req.user;
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const invoice = await bookingService.getBookingInvoiceDownload(
      clientId,
      bookingId,
      role === "admin",
    );
    return ResponseStore.ok(res, invoice);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/:bookingId/checkout
 */
export async function getCheckoutDetails(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const checkout = await bookingService.getCheckoutDetails(clientId, bookingId);
    return ResponseStore.ok(res, checkout);
  } catch (err) {
    
    next(err);
  }
}

/**
 * POST /api/v1/bookings/:bookingId/payment-session
 */
export async function savePaymentSessionId(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { bookingId } = parseParams(BookingIdParamSchema, req.params);
    const { payment_session_id: paymentSessionId } = parseBody(
      SavePaymentSessionSchema,
      req.body,
    );

    await bookingService.savePaymentSessionId(
      clientId,
      bookingId,
      paymentSessionId,
    );

    return ResponseStore.ok(res, {
      message: "Payment session ID saved successfully",
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/bookings/orders/:orderId/verify
 * `orderId` is the payment's `cashfree_order_id`.
 */
export async function verifyPayment(req, res, next) {
  try {
    const phone = req.user?.mobileNumber;
    const { entity_id: clientId } = req.user;
    const { orderId } = parseParams(CashfreeOrderIdParamSchema, req.params);
    const result = await bookingService.verifyPaymentForClient(
      clientId,
      orderId,
    );
    sendBookingConfirmationMessages(orderId, phone).catch((error) => {
      console.error("[booking-confirmation] failed", orderId, error);
    });
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/bookings/webhook
 * Registered in app.js with express.raw() — req.body is a Buffer.
 */
export async function handlePaymentWebhook(req, res, next) {
  try {
    const signature = req.headers["x-webhook-signature"];
    const timestamp = req.headers["x-webhook-timestamp"];
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body ?? {});

    const outcome = await bookingService.processPaymentWebhook(
      rawBody,
      typeof signature === "string" ? signature : undefined,
      typeof timestamp === "string" ? timestamp : undefined,
    );

    if (outcome?.cashfreeOrderId) {
      sendBookingConfirmationMessages(outcome.cashfreeOrderId).catch((error) => {
        console.error("[booking-confirmation] failed", outcome.cashfreeOrderId, error);
      });
    }

    return ResponseStore.ok(res, { success: true });
  } catch (err) {
    next(err);
  }
}

export async function listBookingsForClient(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const query = parseQuery(ListBookingsQuerySchema, req.query);
    const result = await bookingService.listBookingsForClient(clientId, query);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}
