import { getEntityMeta } from "./bookingDisplay";
import { gstLabel, gstOnAmount, readGst } from "./gst";

/**
 * Whole-rupee booking advance, matching the booking API.
 *
 * @param {number} gross
 * @param {number|null|undefined} percentage
 * @returns {number|null}
 */
function bookingAdvance(gross, percentage) {
  if (percentage == null || !Number.isFinite(percentage)) return null;
  const advance = Math.round((gross * percentage) / 100);
  return advance >= 1 ? advance : null;
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {string}
 */
export function wishlistItemTitle(item) {
  const name = item.snapshot?.name;
  if (typeof name === "string" && name.trim()) return name.trim();
  return wishlistItemEntity(item).label;
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {string}
 */
export function wishlistItemSubtitle(item) {
  if (item.pickup_address && item.drop_address) {
    return `${item.pickup_address} → ${item.drop_address}`;
  }
  return item.snapshot?.label?.trim() || wishlistItemEntity(item).label;
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {{ label: string, icon: string }}
 */
export function wishlistItemEntity(item) {
  return getEntityMeta(String(item.product_type ?? "").replaceAll("-", "_"));
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {string}
 */
export function wishlistBodyguardId(item) {
  const id = item.options?.bodyguard_id;
  return typeof id === "string" ? id.trim() : "";
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {string}
 */
export function wishlistItemCategory(item) {
  const category = item.options?.category;
  return typeof category === "string" ? category.trim() : "";
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {string}
 */
export function wishlistItemPackage(item) {
  const label = item.options?.package_label;
  if (typeof label === "string" && label.trim()) return label.trim();
  if (typeof item.hours === "number") return `${item.hours} hrs`;
  return "—";
}

/**
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @returns {number|null} Whole rupees, or null when the price is unknown.
 */
export function wishlistLineTotal(item) {
  if (typeof item.unit_price !== "number") return null;
  return item.unit_price * item.quantity;
}

/**
 * Booking advance for one wishlist line, then that product's GST on the advance.
 * The advance is the utility booking percentage of the line total, matching a
 * single-product booking. `total` stays null until that percentage is known.
 *
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @param {number|null} [percentage]
 * @returns {{ gross: number, taxable: number|null, label: string, gstAmount: number, total: number|null }|null}
 */
export function wishlistLineGst(item, percentage = null) {
  const gross = wishlistLineTotal(item);
  if (gross == null) return null;
  const advance = bookingAdvance(gross, percentage);
  const gst = readGst(item);
  const tax = advance != null && gst ? gstOnAmount(advance, gst) : null;
  return {
    gross,
    taxable: advance,
    label: gstLabel(gst),
    gstAmount: tax?.gstAmount ?? 0,
    total: advance == null ? null : (tax?.total ?? advance),
  };
}

/**
 * Amount Cashfree charges for one wishlist line: the booking advance plus
 * that product's GST.
 *
 * @param {import("../api/wishlist.api").WishlistItem} item
 * @param {number|null} [percentage]
 * @returns {number|null}
 */
export function wishlistCheckoutAmount(item, percentage = null) {
  const type = String(item?.product_type ?? "");
  if (type !== "bodyguard" && type !== "car" && type !== "car-booking") return null;
  const charge = wishlistLineGst(item, percentage);
  if (!charge || charge.total == null) return null;
  if (
    (type === "car" || type === "car-booking") &&
    (!item.pickup_address || !item.drop_address || !item.hours || !item.km)
  ) {
    return null;
  }
  return charge.total;
}

/**
 * @param {import("../api/wishlist.api").WishlistItem[]} items
 * @param {number|null} [percentage]
 * @returns {{ lines: number, units: number, amount: number, hasUnpriced: boolean }}
 * `amount` is the sum of booking advances after each product's GST.
 */
export function wishlistTotals(items, percentage = null) {
  let units = 0;
  let amount = 0;
  let hasUnpriced = false;

  for (const item of items) {
    units += item.quantity;
    const total = wishlistCheckoutAmount(item, percentage);
    if (total === null) hasUnpriced = true;
    else amount += total;
  }

  return { lines: items.length, units, amount, hasUnpriced };
}
