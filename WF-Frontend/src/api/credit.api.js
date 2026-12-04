import api from "./axios";

/**
 * POST /credits/purchase — creates a pending credit purchase (pay via Cashfree).
 *
 * @param {{ credits: number }} payload
 * @returns {Promise<{ purchase: { id: string; client_id: string; credits: number; amount_paise: number; cashfree_order_id: string; payment_status: string } }>}
 */
export async function createCreditPurchase({ credits }) {
  const response = await api.post("/credits/purchase", { credits });
  return response.data;
}

/**
 * POST /credits/purchase — alias for {@link createCreditPurchase}.
 *
 * @param {{ credits: number }} payload
 * @returns {ReturnType<typeof createCreditPurchase>}
 */
export async function purchaseCredits({ credits }) {
  return createCreditPurchase({ credits });
}

/**
 * GET /credits/:purchaseId/checkout
 *
 * @param {string} purchaseId
 * @returns {Promise<{
 *   purchaseId: string;
 *   cashfreeOrderId: string;
 *   paymentSessionId: string;
 *   amount: number;
 *   currency: string;
 *   environment: "sandbox"|"production";
 * }>}
 */
export async function getCreditPurchaseCheckout(purchaseId) {
  const response = await api.get(`/credits/${purchaseId}/checkout`);
  return response.data;
}

/**
 * GET /credits/orders/:orderId/verify
 *
 * @param {string} cashfreeOrderId
 * @returns {Promise<{
 *   purchaseId: string;
 *   credits: number;
 *   amountPaise: number;
 *   paymentStatus: string;
 *   cashfreeOrderId: string;
 *   balanceAfter: number;
 * }>}
 */
export async function verifyCreditPurchasePayment(cashfreeOrderId) {
  const response = await api.get(`/credits/orders/${cashfreeOrderId}/verify`);
  return response.data;
}
