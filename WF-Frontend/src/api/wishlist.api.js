import api from "./axios";

/**
 * @typedef {object} WishlistItem
 * @property {string} id
 * @property {string} wishlist_id
 * @property {string} product_type
 * @property {string} product_id
 * @property {string|null} category_id
 * @property {string|null} sub_category_id
 * @property {string|null} type
 * @property {number} quantity
 * @property {number|null} unit_price Whole rupees.
 * @property {number|null} hours
 * @property {number|null} [km]
 * @property {string|null} booking_start
 * @property {string|null} booking_end
 * @property {string|null} location
 * @property {string|null} [pickup_address]
 * @property {string|null} [drop_address]
 * @property {string|null} notes
 * @property {Record<string, unknown>|null} options
 * @property {{ name?: string, image_key?: string|null, label?: string }|null} snapshot
 * @property {{ mode: "cgst_sgst"|"igst", rate: string }|null} [gst] Product GST for this line.
 * @property {boolean} [checked_out]
 * @property {string} created_at
 */

/**
 * GET /wishlist — the signed-in client's wishlist lines.
 *
 * @returns {Promise<{ wishlist_id: string|null, items: WishlistItem[] }>}
 */
export async function getWishlist() {
  const response = await api.get("/wishlist");
  const data = response.data;

  return {
    wishlist_id: typeof data?.wishlist_id === "string" ? data.wishlist_id : null,
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

/**
 * POST /wishlist/items
 *
 * @param {object} payload
 * @param {string} payload.product_id
 * @param {string} [payload.category_id]
 * @param {string} [payload.sub_category_id]
 * @param {string} [payload.type]
 * @param {number} [payload.quantity]
 * @param {number} [payload.unit_price] Whole rupees.
 * @param {number} [payload.hours]
 * @param {number} [payload.km]
 * @param {string} payload.booking_start
 * @param {string} payload.booking_end
 * @param {string} [payload.location]
 * @param {string} [payload.pickup_address]
 * @param {string} [payload.drop_address]
 * @param {string} [payload.notes]
 * @param {Record<string, unknown>} [payload.options]
 * @returns {Promise<WishlistItem>}
 */
export async function addWishlistItem(payload) {
  const response = await api.post("/wishlist/items", payload);
  return response.data.item;
}

/**
 * PATCH /wishlist/items/:itemId
 *
 * @param {string} itemId
 * @param {number} quantity
 * @returns {Promise<WishlistItem>}
 */
export async function updateWishlistItemQuantity(itemId, quantity) {
  const response = await api.patch(`/wishlist/items/${itemId}`, { quantity });
  return response.data.item;
}

/**
 * POST /wishlist/checkout — one booking per line, one Cashfree payment session.
 *
 * @returns {Promise<{
 *   bookings: object[],
 *   failed: { item_id: string, message: string }[],
 *   checkout: {
 *     cashfreeOrderId: string,
 *     paymentSessionId: string,
 *     amount: number,
 *     currency: string,
 *     environment: "sandbox"|"production",
 *   }|null,
 * }>}
 */
export async function checkoutEntireWishlist() {
  const response = await api.post("/wishlist/checkout");
  return {
    bookings: Array.isArray(response.data?.bookings) ? response.data.bookings : [],
    failed: Array.isArray(response.data?.failed) ? response.data.failed : [],
    checkout: response.data?.checkout ?? null,
  };
}

/**
 * DELETE /wishlist/items/:itemId
 *
 * @param {string} itemId
 * @returns {Promise<{ item_id: string }>}
 */
export async function removeWishlistItem(itemId) {
  const response = await api.delete(`/wishlist/items/${itemId}`);
  return { item_id: response.data.item_id };
}
