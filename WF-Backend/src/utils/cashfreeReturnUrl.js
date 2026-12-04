import { env } from "../config/env.js";

/**
 * Cashfree `order_meta.return_url`. `{order_id}` is replaced by Cashfree.
 *
 * @returns {string}
 */
export function cashfreePaymentReturnUrl() {
  const base = String(env.FRONTEND_URL ?? "http://localhost:8081").replace(
    /\/$/,
    "",
  );
  return `${base}/payments/return?order_id={order_id}`;
}
