/**
 * @param {unknown} error
 * @returns {boolean}
 */
export function shouldUseWebCheckoutFallback(_error) {
  return false;
}

/** Web app always opens Cashfree via the embedded checkout modal. */
export function shouldOpenWebCashfreeCheckout() {
  return true;
}

/**
 * @deprecated Native SDK removed — use CashfreeCheckoutModal instead.
 */
export async function openCashfreeCheckout() {
  throw new Error("Use CashfreeCheckoutModal for web checkout.");
}
