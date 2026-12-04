/**
 * @file credit.service.js
 * @description Wallet balance, purchases, history, and signup initialization.
 */

import { randomUUID } from "crypto";
import { ClientDao } from "../../dao/ClientDAO.js";
import { env } from "../../config/env.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { requireOwnerId } from "../../utils/ownerId.js";
import { cashfreePg } from "../../utils/cashfreePg.client.js";
import { cashfreePaymentReturnUrl } from "../../utils/cashfreeReturnUrl.js";
import { CreditDAO } from "./credit.dao.js";
import { BROWSE_PAGINATION_CREDIT_COST } from "./credit.validation.js";
import {
  describeCreditPackages,
  isCreditPackage,
  listPriceInr,
} from "./credit.packages.js";

const clientDao = new ClientDao();
const creditDao = new CreditDAO();

const ORDER_EXPIRY_MINUTES = 20;

/** @type {import("@prisma/client").Prisma.CreditHistorySelect} */
const VERIFY_PURCHASE_SELECT = {
  id: true,
  client_id: true,
  type: true,
  credits: true,
  amount_paid_paise: true,
  payment_status: true,
  cashfree_order_id: true,
  cashfree_payment_id: true,
  balance_after: true,
};

/**
 * One credit price in INR (`CREDIT_PRICE` env, rupees — not paise).
 *
 * @returns {number}
 */
export function getCreditUnitPriceInr() {
  const creditPriceInr = Number(process.env.CREDIT_PRICE);
  if (!Number.isFinite(creditPriceInr) || creditPriceInr <= 0) {
    throw new AppError(
      500,
      ErrorCodes.INTERNAL_ERROR,
      "CREDIT_PRICE env var is missing or invalid",
    );
  }
  return creditPriceInr;
}

/**
 * Starting balance for a new client: leftover guest credits, never a separate
 * signup grant, and never above `DEFAULT_CREDIT`.
 *
 * @param {unknown} outstandingCredits
 * @returns {number}
 */
export function resolveOutstandingSignupCredits(outstandingCredits) {
  const capRaw = Number(process.env.DEFAULT_CREDIT ?? 0);
  const cap = Number.isFinite(capRaw) && capRaw > 0 ? Math.trunc(capRaw) : 0;
  const remaining = Number(outstandingCredits);

  if (!Number.isFinite(remaining) || remaining <= 0 || cap === 0) {
    return 0;
  }

  return Math.min(Math.trunc(remaining), cap);
}

/**
 * Creates the initial credit wallet for a newly registered client.
 * Balance is the guest credits still left before login.
 *
 * @param {string} clientId
 * @param {unknown} [outstandingCredits]
 * @returns {Promise<import("./credit.types.js").ClientCredit>}
 */
export async function initializeCredits(clientId, outstandingCredits) {
  if (!clientId) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "client_id is required",
    );
  }

  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const existingCredit = await creditDao.getCreditForClient(clientId);
  if (existingCredit) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Client already has credit",
    );
  }

  return creditDao.storeCreditForClient(
    clientId,
    resolveOutstandingSignupCredits(outstandingCredits),
  );
}

/**
 * @param {string} clientId
 * @returns {Promise<import("./credit.types.js").CreditSummary>}
 */
export async function getCredits(clientId) {
  clientId = requireOwnerId(clientId);
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const credit = await creditDao.getCreditForClient(clientId);
  if (!credit) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      "Credit record not found for client",
    );
  }

  return {
    client_id: credit.client_id,
    credits: credit.credits,
    first_purchase: !(await creditDao.hasCreditPurchase(clientId)),
  };
}

/**
 * Server-side unlock cost for a bodyguard (never trust the client).
 * Resolved from the `credits` table tier containing the bodyguard's `selling_price`;
 * costs 0 if there is no selling price or no matching tier.
 *
 * @param {string} bodyguardId
 * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
 * @returns {Promise<number>}
 */
export async function getBodyguardUnlockCreditCost(bodyguardId, tx) {
  const db = tx ?? creditDao.prisma;
  const bodyguard = await db.bodyguard.findUnique({
    where: { id: bodyguardId },
    select: { id: true, selling_price: true },
  });

  if (!bodyguard) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Bodyguard not found");
  }

  // Cost comes from the credits table, keyed on the selling price range.
  if (typeof bodyguard.selling_price !== "number") return 0;

  const tier = await creditDao.findCreditTierForPrice(
    bodyguard.selling_price,
    tx,
  );

  return tier ? Math.max(0, Number(tier.credits) || 0) : 0;
}

/**
 * @param {import("./credit.validation.js").SpendCreditSchema extends infer U ? U : never} payload
 * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
 * @returns {Promise<number>}
 */
export async function resolveSpendCreditsAmount(payload, tx) {
  if (payload.type === "browse_pagination") {
    return BROWSE_PAGINATION_CREDIT_COST;
  }

  if (payload.type === "profile_unlock") {
    if (payload.product !== "bodyguard" || payload.entity_type !== "bodyguard") {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "Unsupported profile unlock product",
      );
    }
    return getBodyguardUnlockCreditCost(payload.entity_id, tx);
  }

  throw new AppError(400, ErrorCodes.BAD_REQUEST, "Unsupported spend type");
}

/**
 * @param {import("zod").infer<typeof import("./credit.validation.js").SpendCreditSchema>} payload
 * @returns {import("./credit.dao.js").CreditSpendLedger}
 */
function buildSpendLedger(payload) {
  if (payload.type === "profile_unlock") {
    return {
      type: "profile_unlock",
      product: "bodyguard",
      category: payload.category ?? null,
      entity_type: "bodyguard",
      entity_id: payload.entity_id,
      unlocked_profile_id: payload.entity_id,
    };
  }

  return {
    type: "browse_pagination",
    product: payload.product,
    category: payload.category ?? null,
    page: payload.page,
  };
}

/**
 * Deduct credits and write a ledger row (optionally inside an existing transaction).
 *
 * @param {string} clientId
 * @param {import("zod").infer<typeof import("./credit.validation.js").SpendCreditSchema>} payload
 * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
 * @returns {Promise<{ client_id: string; credits: number; credits_spent: number }>}
 */
export async function spendCredits(clientId, payload, tx) {
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const run = async (transactionClient) => {
    const spendAmount = await resolveSpendCreditsAmount(payload, transactionClient);
    const ledger = buildSpendLedger(payload);
    const balance = await creditDao.debitCreditsForClient(
      clientId,
      spendAmount,
      ledger,
      transactionClient,
    );

    return {
      client_id: clientId,
      credits: balance,
      credits_spent: spendAmount > 0 ? spendAmount : 0,
    };
  };

  if (tx) {
    return run(tx);
  }

  return creditDao.prisma.$transaction(run);
}

/**
 * @returns {string}
 */
function generateCreditPurchaseId() {
  return `ch_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

/**
 * @param {string} creditPurchaseId
 * @returns {string}
 */
function generateCashfreeOrderIdForCreditPurchase(creditPurchaseId) {
  return `cf_${creditPurchaseId}_${Date.now()}`;
}

/**
 * @param {string} orderId
 * @returns {boolean}
 */
function isCreditCashfreeOrderId(orderId) {
  return typeof orderId === "string" && orderId.startsWith("cf_ch_");
}

/**
 * @param {object|null|undefined} source
 * @returns {{ purchaseId: string, clientId: string, credits: number, amountPaise: number }|null}
 */
function readCreditOrderTags(source) {
  const tags = source?.order_tags ?? source?.data?.order_tags ?? source?.data?.order?.order_tags;
  if (!tags || typeof tags !== "object") return null;

  const credits = Number(tags.credits);
  const amountPaise = Number(tags.amount_paise);
  if (
    !tags.purchase_id ||
    !tags.client_id ||
    !Number.isInteger(credits) ||
    credits <= 0 ||
    !Number.isInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    return null;
  }

  return {
    purchaseId: String(tags.purchase_id),
    clientId: String(tags.client_id),
    credits,
    amountPaise,
  };
}

/**
 * @param {string} cashfreeOrderId
 * @param {object} [payload]
 * @returns {Promise<{ tags: { purchaseId: string, clientId: string, credits: number, amountPaise: number }|null, orderStatus: string|null, cashfreePaymentId: string|null }>}
 */
async function creditOrderContext(cashfreeOrderId, payload) {
  const cfResponse = await cashfreePg.PGFetchOrder(cashfreeOrderId);
  return {
    tags:
      readCreditOrderTags(payload) ??
      readCreditOrderTags(cfResponse.data) ??
      readCreditOrderTags(cfResponse),
    orderStatus: cfResponse.data?.order_status ?? null,
    cashfreePaymentId:
      payload?.data?.payment?.cf_payment_id ??
      cfResponse.data?.cf_order_id ??
      null,
  };
}

/**
 * @param {import("@prisma/client").CreditHistory} purchase
 * @returns {object}
 */
function toPurchasePayload(purchase) {
  return {
    purchaseId: purchase.id,
    credits: purchase.credits,
    amountPaise: purchase.amount_paid_paise,
    paymentStatus: purchase.payment_status,
    cashfreeOrderId: purchase.cashfree_order_id,
    balanceAfter: purchase.balance_after,
  };
}

/**
 * @param {string} phone
 * @returns {string}
 */
function normalizeCustomerPhone(phone) {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  throw new AppError(
    400,
    ErrorCodes.BAD_REQUEST,
    "A valid phone number is required on your profile before paying.",
  );
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatToCashfreeISOString(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const offsetHours = pad(Math.floor(Math.abs(offsetMinutes) / 60));
  const offsetMins = pad(Math.abs(offsetMinutes) % 60);

  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes()) +
    ":" +
    pad(date.getSeconds()) +
    sign +
    offsetHours +
    ":" +
    offsetMins
  );
}

/**
 * @param {unknown} paymentMethod
 * @returns {string|null}
 */
function extractPaymentMethodLabel(paymentMethod) {
  if (!paymentMethod || typeof paymentMethod !== "object") {
    return null;
  }
  const keys = Object.keys(paymentMethod);
  return keys.length > 0 ? keys[0] : null;
}

/**
 * Pack prices for the credits screen. The 75-credit pack is the decoy:
 * it costs 95% of the 100-credit list price, so the larger pack is the clear deal.
 *
 * @returns {{ discount_percent: number, packages: ReturnType<typeof describeCreditPackages> }}
 */
export function getCreditPackages() {
  return {
    discount_percent: 10,
    packages: describeCreditPackages(getCreditUnitPriceInr()),
  };
}

/**
 * Starts Cashfree checkout for a credit pack. The `credit_history` row is
 * written only after payment is `paid` or `failed`.
 *
 * @param {string} clientId
 * @param {number} creditsToPurchase
 * @returns {Promise<{ purchase: object }>}
 */
export async function createCreditPurchase(clientId, creditsToPurchase) {
  if (!isCreditPackage(creditsToPurchase)) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Choose a credit pack of 50, 75, or 100",
    );
  }

  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const wallet = await creditDao.getCreditForClient(clientId);
  if (!wallet) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      "Credit record not found for client",
    );
  }

  const id = generateCreditPurchaseId();
  const cashfreeOrderId = generateCashfreeOrderIdForCreditPurchase(id);
  const listInr = listPriceInr(creditsToPurchase, getCreditUnitPriceInr());
  const quote = await creditDao.quoteCreditPurchase({ clientId, listInr });
  const orderAmountRupees = Math.round(quote.amountPaise / 100);

  if (!Number.isFinite(orderAmountRupees) || orderAmountRupees <= 0) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Invalid purchase amount for payment",
    );
  }

  const customerPhone = normalizeCustomerPhone(client.phone);
  const customerName =
    [client.first_name, client.last_name].filter(Boolean).join(" ").trim() ||
    "WENS FORCE Client";
  const expiresAt = new Date(Date.now() + ORDER_EXPIRY_MINUTES * 60 * 1000);

  let cfResponse;
  try {
    cfResponse = await cashfreePg.PGCreateOrder({
      order_id: cashfreeOrderId,
      order_amount: orderAmountRupees,
      order_currency: "INR",
      order_expiry_time: formatToCashfreeISOString(expiresAt),
      customer_details: {
        customer_id: clientId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50),
        customer_phone: customerPhone,
        customer_email: client.email?.trim() || "client@wensforce.app",
        customer_name: customerName,
      },
      order_meta: {
        return_url: cashfreePaymentReturnUrl(),
      },
      order_tags: {
        purchase_id: id,
        client_id: clientId,
        credits: String(creditsToPurchase),
        amount_paise: String(quote.amountPaise),
      },
    });
  } catch (error) {
    const message =
      error?.response?.data?.message ??
      error?.message ??
      "Could not create Cashfree order";
    throw new AppError(502, ErrorCodes.BAD_REQUEST, message);
  }

  const paymentSessionId = cfResponse.data?.payment_session_id;
  if (!paymentSessionId) {
    throw new AppError(
      502,
      ErrorCodes.INTERNAL_ERROR,
      "Cashfree did not return a payment session",
    );
  }

  return {
    purchase: {
      id,
      client_id: clientId,
      credits: creditsToPurchase,
      amount_paise: quote.amountPaise,
      cashfree_order_id: cashfreeOrderId,
      payment_session_id: paymentSessionId,
      environment: env.CASHFREE_ENV === "production" ? "production" : "sandbox",
      first_purchase_discount: quote.firstPurchase === true,
    },
  };
}

/**
 * @param {string} clientId
 * @param {string} purchaseId
 * @returns {Promise<import("@prisma/client").CreditHistory>}
 */
async function getCreditPurchaseForClient(clientId, purchaseId) {
  const purchase = await creditDao.findCreditPurchaseById(purchaseId);

  if (!purchase) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Credit purchase not found");
  }

  if (purchase.client_id !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Credit purchase not found");
  }

  return purchase;
}

/**
 * Creates (or reuses) a Cashfree payment session for a credit purchase.
 *
 * @param {string} clientId
 * @param {string} purchaseId
 * @returns {Promise<object>}
 */
export async function getCheckoutDetails(clientId, purchaseId) {
  const purchase = await getCreditPurchaseForClient(clientId, purchaseId);

  if (purchase.payment_status === "paid" || purchase.payment_status === "failed") {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "This credit payment is already settled",
    );
  }

  throw new AppError(
    400,
    ErrorCodes.BAD_REQUEST,
    "This payment can no longer be continued. Start a new credit purchase.",
  );
}

/**
 * @param {string} clientId
 * @param {string} purchaseId
 * @param {string} paymentSessionId
 * @returns {Promise<void>}
 */
export async function savePaymentSessionId(
  clientId,
  purchaseId,
  paymentSessionId,
) {
  const purchase = await getCreditPurchaseForClient(clientId, purchaseId);

  if (purchase.payment_status !== "pending") {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Credit purchase is not pending payment",
    );
  }

  await creditDao.savePaymentSessionId(purchaseId, paymentSessionId);
}

/**
 * @param {string} clientId
 * @param {string} cashfreeOrderId
 * @returns {Promise<object>}
 */
export async function verifyPaymentForClient(clientId, cashfreeOrderId) {
  const purchase = await creditDao.findByCashfreeOrderId(
    cashfreeOrderId,
    VERIFY_PURCHASE_SELECT,
  );

  if (purchase && purchase.type !== "credit_purchase" && !isCreditCashfreeOrderId(cashfreeOrderId)) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Credit purchase not found");
  }

  if (purchase && purchase.client_id !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Credit purchase not found");
  }

  if (purchase?.payment_status === "paid" || purchase?.payment_status === "failed") {
    return toPurchasePayload(purchase);
  }

  const context = await creditOrderContext(cashfreeOrderId);
  const tags = context.tags;
  if (tags && tags.clientId !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Credit purchase not found");
  }

  if (!purchase && !tags) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Credit purchase not found");
  }

  const settled = await settleFromCashfreeStatus({
    cashfreeOrderId,
    orderStatus: context.orderStatus,
    tags,
    purchase,
    cashfreePaymentId: context.cashfreePaymentId,
  });

  if (!settled) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "Payment was not completed");
  }

  return toPurchasePayload(settled);
}

/**
 * @param {object} params
 * @param {string} params.cashfreeOrderId
 * @param {string|null} params.orderStatus
 * @param {{ purchaseId: string, clientId: string, credits: number, amountPaise: number }|null} params.tags
 * @param {import("@prisma/client").CreditHistory|null} params.purchase
 * @param {string|null} params.cashfreePaymentId
 * @param {object|null} [params.webhookPayload]
 * @returns {Promise<import("@prisma/client").CreditHistory|null>}
 */
async function settleFromCashfreeStatus({
  cashfreeOrderId,
  orderStatus,
  tags,
  purchase,
  cashfreePaymentId,
  webhookPayload = null,
}) {
  const paymentStatus =
    orderStatus === "PAID"
      ? "paid"
      : orderStatus === "EXPIRED" || orderStatus === "TERMINATED"
        ? "failed"
        : null;

  if (!paymentStatus) return null;

  return creditDao.settleCreditPurchase({
    cashfreeOrderId,
    paymentStatus,
    purchaseId: purchase?.id ?? tags?.purchaseId,
    clientId: purchase?.client_id ?? tags?.clientId,
    credits: purchase?.credits ?? tags?.credits,
    amountPaise: purchase?.amount_paid_paise ?? tags?.amountPaise,
    paymentSessionId: purchase?.payment_session_id ?? null,
    cashfreePaymentId,
    webhookPayload,
  });
}

/**
 * Handles Cashfree webhook events for credit purchases (signature already verified).
 *
 * @param {string} eventType
 * @param {object} payload
 * @returns {Promise<boolean>} True if the event was for a credit purchase.
 */
export async function handlePaymentWebhookPayload(eventType, payload) {
  const cashfreeOrderId = payload?.data?.order?.order_id;
  if (!cashfreeOrderId) {
    return false;
  }

  const existing = await creditDao.findByCashfreeOrderId(cashfreeOrderId, {
    id: true,
    type: true,
    client_id: true,
    credits: true,
    amount_paid_paise: true,
    payment_status: true,
    payment_session_id: true,
  });

  if (existing && existing.type !== "credit_purchase") {
    return false;
  }

  if (!existing && !isCreditCashfreeOrderId(cashfreeOrderId)) {
    return false;
  }

  if (eventType !== "PAYMENT_SUCCESS_WEBHOOK" && eventType !== "PAYMENT_FAILED_WEBHOOK") {
    return false;
  }

  if (existing?.payment_status === "paid") {
    return true;
  }

  if (eventType === "PAYMENT_FAILED_WEBHOOK" && existing?.payment_status === "failed") {
    return true;
  }

  const context = await creditOrderContext(cashfreeOrderId, payload);
  const orderStatus =
    eventType === "PAYMENT_SUCCESS_WEBHOOK" ? "PAID" : context.orderStatus ?? "TERMINATED";

  const settled = await settleFromCashfreeStatus({
    cashfreeOrderId,
    orderStatus: eventType === "PAYMENT_FAILED_WEBHOOK" ? "TERMINATED" : orderStatus,
    tags: context.tags,
    purchase: existing,
    cashfreePaymentId: context.cashfreePaymentId,
    webhookPayload: payload,
  });

  return Boolean(settled);
}

/**
 * Cashfree webhook entrypoint for credit purchases (`POST /api/v1/credits/webhook`).
 *
 * @param {string} rawBody
 * @param {string|undefined} signature
 * @param {string|undefined} timestamp
 * @returns {Promise<void>}
 */
export async function processPaymentWebhook(rawBody, signature, timestamp) {
  if (!signature || !timestamp) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Missing webhook signature headers",
    );
  }

  let event;
  try {
    event = cashfreePg.PGVerifyWebhookSignature(signature, rawBody, timestamp);
  } catch {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "Invalid signature");
  }

  const eventType = event.type;
  const payload = event.object ?? JSON.parse(rawBody);

  if (eventType === "PAYMENT_SUCCESS_WEBHOOK") {
    const cashfreeOrderId = payload?.data?.order?.order_id;
    if (!cashfreeOrderId) {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "Invalid webhook payload: missing order_id",
      );
    }

    const handled = await handlePaymentWebhookPayload(eventType, payload);
    if (!handled) {
      throw new AppError(
        404,
        ErrorCodes.NOT_FOUND,
        "Credit purchase not found",
      );
    }
    return;
  }

  if (eventType === "PAYMENT_FAILED_WEBHOOK") {
    const cashfreeOrderId = payload?.data?.order?.order_id;
    if (!cashfreeOrderId) {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "Invalid webhook payload: missing order_id",
      );
    }

    const handled = await handlePaymentWebhookPayload(eventType, payload);
    if (!handled) {
      throw new AppError(
        404,
        ErrorCodes.NOT_FOUND,
        "Credit purchase not found",
      );
    }
  }
}

/**
 * @param {string} clientId
 * @param {{ page?: unknown; pageSize?: unknown }} [query]
 */
export async function getCreditHistory(clientId, query = {}) {
  clientId = requireOwnerId(clientId);
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  return creditDao.getCreditHistoryForClient(clientId, {
    page: query.page,
    pageSize: query.pageSize,
  });
}

/** @deprecated Use createCreditPurchase */
export async function purchaseCredits(clientId, creditsToPurchase) {
  return createCreditPurchase(clientId, creditsToPurchase);
}
