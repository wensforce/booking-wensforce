/**
 * @file credit.controller.js
 * @description HTTP handlers for wallet balance, purchases, and credit history.
 */

import { ResponseStore } from "../../utils/responseStore.js";
import * as creditService from "./credit.service.js";
import {
  CashfreeOrderIdParamSchema,
  CreditPurchaseIdParamSchema,
  parseBody,
  parseParams,
  PurchaseCreditSchema,
  SavePaymentSessionSchema,
  SpendCreditSchema,
} from "./credit.validation.js";

/**
 * GET /api/v1/credits/packages — 50 / 75 / 100 packs and the first-purchase price.
 */
export async function getCreditPackages(_req, res, next) {
  try {
    return ResponseStore.ok(res, creditService.getCreditPackages());
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/credits/price — cost of one credit in INR (`CREDIT_PRICE` env).
 */
export async function getCreditUnitPrice(_req, res, next) {
  try {
    const price_inr = creditService.getCreditUnitPriceInr();
    return ResponseStore.ok(res, { price_inr });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/credits
 */
export async function getCredits(req, res, next) {
  try {
    const { entity_id } = req.user;
    const credit = await creditService.getCredits(entity_id);
    return ResponseStore.ok(res, { credit });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/credits — spend credits (unlock, browse pagination). Cost is computed on the server.
 */
export async function updateCredits(req, res, next) {
  try {
    const { entity_id } = req.user;
    const payload = parseBody(SpendCreditSchema, req.body);
    const credit = await creditService.spendCredits(entity_id, payload);
    return ResponseStore.ok(res, { credit });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/credits/purchase — create pending purchase (pay via Cashfree checkout).
 */
export async function purchaseCredits(req, res, next) {
  try {
    const { entity_id } = req.user;
    const { credits } = parseBody(PurchaseCreditSchema, req.body);
    const result = await creditService.createCreditPurchase(entity_id, credits);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/credits/:purchaseId/checkout
 */
export async function getCheckoutDetails(req, res, next) {
  try {
    const { entity_id } = req.user;
    const { purchaseId } = parseParams(CreditPurchaseIdParamSchema, req.params);
    const checkout = await creditService.getCheckoutDetails(entity_id, purchaseId);
    return ResponseStore.ok(res, checkout);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/credits/:purchaseId/payment-session
 */
export async function savePaymentSessionId(req, res, next) {
  try {
    const { entity_id } = req.user;
    const { purchaseId } = parseParams(CreditPurchaseIdParamSchema, req.params);
    const { payment_session_id: paymentSessionId } = parseBody(
      SavePaymentSessionSchema,
      req.body,
    );

    await creditService.savePaymentSessionId(
      entity_id,
      purchaseId,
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
 * GET /api/v1/credits/orders/:orderId/verify
 * `orderId` is the purchase's `cashfree_order_id`.
 */
export async function verifyPayment(req, res, next) {
  try {
    const { entity_id } = req.user;
    const { orderId } = parseParams(CashfreeOrderIdParamSchema, req.params);
    const result = await creditService.verifyPaymentForClient(entity_id, orderId);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/credits/history
 */
export async function getCreditHistory(req, res, next) {
  try {
    if (req.user?.role === "admin") {
      return ResponseStore.ok(res, { history: null });
    }

    const { entity_id } = req.user;
    const payload = await creditService.getCreditHistory(entity_id, req.query);
    return ResponseStore.ok(res, payload);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/credits/webhook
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

    await creditService.processPaymentWebhook(
      rawBody,
      typeof signature === "string" ? signature : undefined,
      typeof timestamp === "string" ? timestamp : undefined,
    );

    return ResponseStore.ok(res, { success: true });
  } catch (err) {
    next(err);
  }
}
