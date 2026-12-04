/** Fixed wallet packs. 75 is priced just under the 100-pack so 100 is the obvious choice. */
export const CREDIT_PACKAGES = [
  { credits: 50, role: "starter" },
  { credits: 75, role: "decoy" },
  { credits: 100, role: "best" },
];

export const FIRST_PURCHASE_DISCOUNT_RATE = 0.1;

/** 75-credit pack costs this fraction of the full 100-credit list price. */
const DECOY_OF_BEST_PACK = 0.95;

/**
 * Whole rupees. Fractional results are rounded to the nearest rupee.
 *
 * @param {number} credits
 * @param {number} unitPriceInr
 * @returns {number}
 */
export function listPriceInr(credits, unitPriceInr) {
  const unit = Number(unitPriceInr);
  if (!Number.isFinite(unit) || unit <= 0) return 0;
  if (credits === 75) return Math.round(100 * unit * DECOY_OF_BEST_PACK);
  return Math.round(credits * unit);
}

/**
 * @param {number} listInr
 * @param {boolean} firstPurchase
 * @returns {number}
 */
export function chargeInr(listInr, firstPurchase) {
  const list = Math.round(Number(listInr));
  if (!Number.isFinite(list) || list <= 0) return 0;
  if (!firstPurchase) return list;
  return Math.round(list * (1 - FIRST_PURCHASE_DISCOUNT_RATE));
}

/**
 * Cashfree and `amount_paid_paise` still store the charge as paise, but only as whole rupees × 100.
 *
 * @param {number} rupees
 * @returns {number}
 */
export function rupeesToPaise(rupees) {
  return Math.round(Number(rupees)) * 100;
}

/**
 * @param {number} unitPriceInr
 * @returns {Array<{ credits: number, role: string, list_price_inr: number, first_price_inr: number }>}
 */
export function describeCreditPackages(unitPriceInr) {
  return CREDIT_PACKAGES.map((pkg) => {
    const listInr = listPriceInr(pkg.credits, unitPriceInr);
    return {
      credits: pkg.credits,
      role: pkg.role,
      list_price_inr: listInr,
      first_price_inr: chargeInr(listInr, true),
    };
  });
}

/**
 * @param {number} credits
 * @returns {boolean}
 */
export function isCreditPackage(credits) {
  return CREDIT_PACKAGES.some((pkg) => pkg.credits === credits);
}
