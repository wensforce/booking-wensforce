import api from "./axios";

/**
 * @typedef {object} CreateBookingPayload
 * @property {"bodyguard"|"security_guard"|"car"} entity_type
 * @property {string} entity_id
 * @property {number} [amount] Amount in INR (whole rupees). Car bookings store the package price from the server.
 * @property {string} [currency]
 * @property {number} [hours] Whole hours (integer).
 * @property {string} [package_key] Car package key, e.g. "8hr_80km".
 * @property {string} [pickup_address]
 * @property {string} [drop_address]
 * @property {string} first_name
 * @property {string} last_name
 * @property {number} [days] Number of days the per-day package is repeated. Default 1.
 * @property {string|Date} [booking_start]
 * @property {string|Date} [booking_end]
 */

/**
 * GET /bookings/advance-rate — public advance percent from utility `booking_percentage`.
 *
 * @returns {Promise<{ success: boolean, message: string, booking_percentage: number }>}
 */
export async function getBookingAdvanceRate() {
  const response = await api.get("/bookings/advance-rate");
  return response.data;
}

/**
 * POST /bookings
 *
 * @param {CreateBookingPayload} payload
 * @returns {Promise<{ booking: import("@prisma/client").Booking }>}
 */
export async function createBooking(payload) {
  const response = await api.post("/bookings", payload);
  return response.data;
}

/**
 * GET /bookings/client — paginated bookings for the logged-in client.
 *
 * @param {object} [params]
 * @param {number} [params.page=1]
 * @param {number} [params.limit]
 * @param {string} [params.search]
 * @param {string} [params.entity_type]
 * @param {string} [params.status]
 * @param {string} [params.payment_status]
 * @returns {Promise<{
 *   success: boolean;
 *   message: string;
 *   bookings: object[];
 *   page: number;
 *   pageSize: number;
 *   total: number;
 *   pageCount: number;
 * }>}
 */
export async function getBookingsForClient(params = {}) {
  const response = await api.get("/bookings/client", { params });
  return response.data;
}

/**
 * GET /bookings/admin — every booking. Admin only.
 * Filters: booking_id, invoice_no, id.
 *
 * @param {object} [params]
 * @param {number} [params.page=1]
 * @param {number} [params.limit]
 * @param {string} [params.booking_id]
 * @param {string} [params.invoice_no]
 * @param {string} [params.id]
 */
export async function getAdminBookings(params = {}) {
  const response = await api.get("/bookings/admin", { params });
  return response.data;
}

/**
 * GET /bookings/admin/:bookingId — full booking plus client id and phone.
 *
 * @param {string} bookingId Row id.
 */
export async function getAdminBooking(bookingId) {
  const response = await api.get(`/bookings/admin/${bookingId}`);
  return response.data;
}

/**
 * GET /bookings/:bookingId — single booking owned by the logged-in client.
 *
 * @param {string} bookingId
 * @returns {Promise<{ success: boolean; message: string; booking: object }>}
 */
/**
 * GET /bookings/:bookingId/invoice — short-lived PDF url.
 * Allowed for the booking's customer and for an admin.
 *
 * @param {string} bookingId Row id.
 * @returns {Promise<{ success: boolean, url: string, invoice_no: string, filename: string }>}
 */
export async function getBookingInvoice(bookingId) {
  const response = await api.get(`/bookings/${bookingId}/invoice`);
  return response.data;
}

export async function getBookingById(bookingId) {
  const response = await api.get(`/bookings/${bookingId}`);
  return response.data;
}

/**
 * GET /bookings/:bookingId/checkout
 *
 * @param {string} bookingId
 * @returns {Promise<{
 *   cashfreeOrderId: string;
 *   paymentSessionId: string;
 *   amount: number;
 *   currency: string;
 *   environment: "sandbox"|"production";
 * }>}
 */
export async function getBookingCheckout(bookingId) {
  const response = await api.get(`/bookings/${bookingId}/checkout`);
  return response.data;
}

/**
 * GET /bookings/orders/:orderId/verify
 *
 * @param {string} cashfreeOrderId
 * @returns {Promise<object>}
 */
export async function verifyBookingPayment(cashfreeOrderId) {
  const response = await api.get(`/bookings/orders/${cashfreeOrderId}/verify`);
  return response.data;
}
