import { formatCreditHistoryDate } from "./formatCreditHistoryDate";

/** @typedef {"bodyguard"|"security_guard"|"vendor"|"client"|string} BookingEntityType */

export const BOOKINGS_PAGE_SIZE = 6;

export const CARD_SHADOW = {
  shadowColor: "#0B0B0B",
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

/** @type {Record<string, { label: string; icon: string }>} */
export const ENTITY_META = {
  bodyguard: { label: "Bodyguard", icon: "person" },
  security_guard: { label: "Security Guard", icon: "shield" },
  vendor: { label: "Vendor", icon: "briefcase" },
  client: { label: "Client", icon: "person-circle" },
  car: { label: "Car Booking", icon: "car" },
  gourmet_chef: { label: "Gourmet Chef", icon: "restaurant" },
};

export const ENTITY_FILTER_OPTIONS = [
  { label: "All Entity Types", value: "all" },
  { label: "Bodyguard", value: "bodyguard" },
  { label: "Security Guard", value: "security_guard" },
  { label: "Car Booking", value: "car" },
  { label: "Gourmet Chef", value: "gourmet_chef" },
];

export const BOOKING_STATUS_OPTIONS = [
  { label: "All Statuses", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "In Progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

export const PAYMENT_STATUS_OPTIONS = [
  { label: "All Payment Statuses", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
];

export const EMPTY_BOOKING_FILTERS = {
  search: "",
  entityType: "all",
  status: "all",
  paymentStatus: "all",
};

export const EMPTY_ADMIN_BOOKING_FILTERS = {
  bookingId: "",
  invoiceNo: "",
  id: "",
};

/**
 * @param {string} [value]
 * @returns {{ label: string; icon: string }}
 */
export function getEntityMeta(value) {
  if (!value) return { label: "Service", icon: "cube-outline" };
  return (
    ENTITY_META[value] ?? {
      label: value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      icon: "cube-outline",
    }
  );
}

/**
 * Formats a booking `amount` (whole INR) or credit `amount_paise` when `fromPaise` is true.
 *
 * @param {unknown} amount
 * @param {boolean} [fromPaise=false]
 * @returns {string}
 */
export function formatBookingAmount(amount, fromPaise = false) {
  if (amount == null || amount === "") return "—";

  const raw = Number(amount);
  if (!Number.isFinite(raw)) return "—";

  const rupees = fromPaise ? raw / 100 : raw;
  const fractionalPaise =
    fromPaise && Math.abs(Math.trunc(raw) % 100) !== 0;

  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: fractionalPaise ? 2 : 0,
    maximumFractionDigits: fromPaise ? 2 : 0,
  })}`;
}

/**
 * @param {unknown} currency
 * @returns {string}
 */
export function formatBookingCurrency(currency) {
  if (currency == null || currency === "") return "—";
  return String(currency).trim().toUpperCase();
}

/**
 * Payment status lives on `Payment`; list/detail APIs also flatten it to `payment_status`.
 *
 * @param {object|null|undefined} booking
 * @returns {string|null}
 */
export function getBookingPaymentStatus(booking) {
  return booking?.payment?.status ?? booking?.payment_status ?? null;
}

/**
 * @param {object|null|undefined} booking
 * @returns {string}
 */
export function getBookingCurrency(booking) {
  return booking?.payment?.currency ?? booking?.currency ?? "INR";
}

/**
 * Displays API `hours` as a whole number (Prisma `Int`).
 *
 * @param {unknown} hours
 * @returns {string}
 */
export function formatBookingHours(hours) {
  if (hours == null || hours === "") return "—";
  const n = Number(hours);
  if (!Number.isFinite(n)) return "—";
  return String(Math.trunc(n));
}

/**
 * @param {unknown} value
 * @returns {{ date: string; time: string; combined: string }}
 */
export function formatBookingWhen(value) {
  if (value == null || value === "") {
    return { date: "—", time: "", combined: "—" };
  }
  return formatCreditHistoryDate(value);
}

/**
 * @param {string} [status]
 * @returns {string}
 */
export function formatStatusLabel(status) {
  if (!status) return "—";
  return status.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * @param {string} [status]
 * @returns {{ backgroundColor: string; color: string }}
 */
export function getStatusChipColors(status) {
  const value = (status ?? "").toLowerCase();

  if (value === "confirmed" || value === "paid" || value === "completed") {
    return { backgroundColor: "#ECFDF3", color: "#15803D" };
  }
  if (value === "pending") {
    return { backgroundColor: "#F5F5F5", color: "#404040" };
  }
  if (value === "in_progress") {
    return { backgroundColor: "#EFF6FF", color: "#1D4ED8" };
  }
  if (value === "cancelled" || value === "failed") {
    return { backgroundColor: "#FEF2F2", color: "#B91C1C" };
  }
  if (value === "refunded") {
    return { backgroundColor: "#F5F5F5", color: "#737373" };
  }

  return { backgroundColor: "#F5F5F5", color: "#525252" };
}

/**
 * @param {typeof EMPTY_BOOKING_FILTERS} filters
 * @returns {boolean}
 */
export function isBookingFiltersActive(filters) {
  return Boolean(
    String(filters?.search ?? "").trim() ||
      (filters?.entityType && filters.entityType !== "all") ||
      (filters?.status && filters.status !== "all") ||
      (filters?.paymentStatus && filters.paymentStatus !== "all"),
  );
}

/**
 * @param {typeof EMPTY_ADMIN_BOOKING_FILTERS} filters
 * @returns {boolean}
 */
export function isAdminBookingFiltersActive(filters) {
  return Boolean(
    String(filters?.bookingId ?? "").trim() ||
      String(filters?.invoiceNo ?? "").trim() ||
      String(filters?.id ?? "").trim(),
  );
}

/**
 * @param {typeof EMPTY_ADMIN_BOOKING_FILTERS} filters
 * @param {{ page: number; limit: number }} paging
 * @returns {Record<string, string|number>}
 */
export function toAdminBookingsListParams(filters, { page, limit }) {
  /** @type {Record<string, string|number>} */
  const params = { page, limit };
  const bookingId = String(filters?.bookingId ?? "").trim();
  const invoiceNo = String(filters?.invoiceNo ?? "").trim();
  const id = String(filters?.id ?? "").trim();
  if (bookingId) params.booking_id = bookingId;
  if (invoiceNo) params.invoice_no = invoiceNo;
  if (id) params.id = id;
  return params;
}

export function toBookingsListParams(filters, { page, limit }) {
  /** @type {Record<string, string|number>} */
  const params = { page, limit };

  const search = String(filters?.search ?? "").trim();
  if (search) params.search = search;
  if (filters?.entityType && filters.entityType !== "all") {
    params.entity_type = filters.entityType;
  }
  if (filters?.status && filters.status !== "all") params.status = filters.status;
  if (filters?.paymentStatus && filters.paymentStatus !== "all") {
    params.payment_status = filters.paymentStatus;
  }

  return params;
}
