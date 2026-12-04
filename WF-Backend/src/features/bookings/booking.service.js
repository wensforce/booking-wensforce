import { randomUUID } from "crypto";
import { BookingDao } from "../../dao/BookingDAO.js";
import { PaymentDao } from "../../dao/PaymentDAO.js";
import { ClientDao } from "../../dao/ClientDAO.js";
import { env } from "../../config/env.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { cashfreePg } from "../../utils/cashfreePg.client.js";
import { cashfreePaymentReturnUrl } from "../../utils/cashfreeReturnUrl.js";
import * as creditService from "../credits/credit.service.js";
import { BodyguardDAO } from "../../dao/BodyguardDAO.js";
import { getBodyguardUnlockStatusForClient } from "../lookup/bodyguard/bodyguard.service.js";
import { decodeCarPackages } from "./carPackage.js";
import { generateAndSendCheckoutInvoice } from "../../services/invoice.service.js";
import { getInvoiceDownloadUrl } from "../../services/s3.service.js";
import { nextBookingCode } from "../../utils/counters.js";
import { gstOnAmount, readGst } from "../../utils/gst.js";
import { requireOwnerId } from "../../utils/ownerId.js";

const bookingDao = new BookingDao();
const paymentDao = new PaymentDao();
const clientDao = new ClientDao();
const bodyguardDao = new BodyguardDAO();

/** @type {import("@prisma/client").Prisma.PaymentInclude} */
const PAYMENT_WITH_BOOKINGS = {
  bookings: true,
};

/** @type {Record<string, string>} */
const BOOKABLE_ENTITY_MODEL = {
  bodyguard: "bodyguard",
  security_guard: "securityGuard",
  car: "car",
};

/**
 * @returns {string}
 */
function generateBookingId() {
  return `bkg_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

/**
 * Advance percent from the utility row `booking_percentage` (for example "30").
 *
 * @returns {Promise<number>}
 */
export async function getBookingPercentage() {
  const row = await bookingDao.prisma.utility.findUnique({
    where: { item: "booking_percentage" },
  });
  const percentage = Number(row?.value);
  if (
    !row ||
    !Number.isFinite(percentage) ||
    percentage <= 0 ||
    percentage > 100
  ) {
    throw new AppError(
      500,
      ErrorCodes.INTERNAL_ERROR,
      "Booking advance percentage is not configured",
    );
  }
  return percentage;
}

/**
 * Charges the advance only. `stored.amount` is the per-day package price.
 *
 * @param {object} stored
 * @param {number} days
 * @param {number} percentage
 */
function applyAdvance(stored, days, percentage) {
  const perDay = stored.amount;
  const gross = perDay * days;
  const advance = Math.round((gross * percentage) / 100);
  if (!Number.isInteger(advance) || advance < 1) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Advance payment must be at least ₹1",
    );
  }

  const previous =
    stored.details && typeof stored.details === "object" && !Array.isArray(stored.details)
      ? stored.details
      : {};

  return {
    ...stored,
    amount: advance,
    days,
    details: {
      ...previous,
      per_day: perDay,
      days,
      gross,
      booking_percentage: percentage,
      advance,
    },
  };
}

/**
 * Cashfree `order_id` — must be unique per booking.
 *
 * @param {string} bookingId
 * @returns {string}
 */
function generateCashfreeOrderIdForBooking(bookingId) {
  return `wf_${bookingId}_${Date.now()}`;
}

/**
 * @returns {string}
 */
function generatePaymentId() {
  return `pay_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

/**
 * Sends one invoice for the checkout. Payment success does not wait on it.
 *
 * @param {string} cashfreeOrderId
 */
function queueCheckoutInvoice(cashfreeOrderId) {
  generateAndSendCheckoutInvoice(cashfreeOrderId).catch((error) => {
    console.error(
      "Checkout invoice was not sent:",
      error instanceof Error ? error.message : error,
      cashfreeOrderId,
    );
  });
}

/**
 * Flatten payment onto the booking so existing clients still read
 * `payment_status` / `currency` / `cashfree_order_id`.
 *
 * @param {import("@prisma/client").Booking & { payment?: import("@prisma/client").Payment|null }} booking
 */
function toClientBooking(booking) {
  if (!booking) return booking;
  const payment = booking.payment ?? null;
  return {
    ...booking,
    currency: payment?.currency ?? "INR",
    payment_status: payment?.status ?? null,
    cashfree_order_id: payment?.cashfree_order_id ?? null,
    cashfree_payment_id: payment?.cashfree_payment_id ?? null,
    payment_session_id: payment?.payment_session_id ?? null,
  };
}

/**
 * @param {string} entityType
 * @param {string} entityId
 * @returns {Promise<void>}
 */

const BOOKABLE_STATUS_CHECKS = {
  bodyguard: (entityId) =>
    bodyguardDao.getBodyguardStatus(entityId),

  // security_guard: (entityId) =>
  //   securityGuardDao.getSecurityGuardStatus(entityId),
};

async function assertBookableEntityExists(entityType, entityId) {
  const model = BOOKABLE_ENTITY_MODEL[entityType];

  if (!model) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      `Unsupported entity_type: ${entityType}`,
    );
  }

  const label = entityType.replaceAll("_", " ");
  const notFoundMessage = `${label} not found`;
  const getStatus = BOOKABLE_STATUS_CHECKS[entityType];

  if (getStatus) {
    const entityStatus = await getStatus(entityId);

    if (!entityStatus) {
      throw new AppError(404, ErrorCodes.NOT_FOUND, notFoundMessage);
    }

    if (entityStatus.status === "occupied") {
      throw new AppError(
        409,
        ErrorCodes.CONFLICT,
        `This ${label} is currently occupied`,
      );
    }
  }

  const entity = await bookingDao.findById(model, entityId);

  if (!entity) {
    throw new AppError(
      404,
      ErrorCodes.NOT_FOUND,
      notFoundMessage,
    );
  }

  if (entityType === "car" && entity.status !== "approved") {
    throw new AppError(
      409,
      ErrorCodes.CONFLICT,
      "This car is not available to book",
    );
  }
}

/**
 * Paid bodyguard profiles can be booked only after this client unlocks them.
 * In-house profiles and profiles with `locked === false` stay bookable.
 *
 * @param {string} clientId
 * @param {string} entityType
 * @param {string} entityId
 * @returns {Promise<void>}
 */
async function assertProfileUnlockedForBooking(clientId, entityType, entityId) {
  if (entityType !== "bodyguard") return;

  const access = await getBodyguardUnlockStatusForClient(clientId, entityId);
  if (!access.unlocked) {
    throw new AppError(
      403,
      ErrorCodes.FORBIDDEN,
      "Unlock this profile before booking",
    );
  }
}

/**
 * Car hours, km, and amount are taken from `Car.pricing`, not from the client.
 * The key format is shared with `cost_pricing` (`8hr_80km`).
 *
 * @param {import("zod").infer<typeof import("./booking.validation.js").CreateBookingSchema>} payload
 */
async function resolveStoredBooking(payload) {
  if (payload.entity_type !== "car") {
    return {
      amount: payload.amount,
      hours: payload.hours ?? null,
      km: null,
      pickup_address: null,
      drop_address: null,
      booking_start: payload.booking_start ?? null,
      booking_end: payload.booking_end ?? null,
      details: undefined,
    };
  }

  const car = await bookingDao.findById("car", payload.entity_id);
  const selected = decodeCarPackages(car?.pricing).find(
    (pkg) => pkg.key === payload.package_key,
  );
  if (!selected) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Choose a valid car package",
    );
  }

  const bookingStart = payload.booking_start ?? null;
  const bookingEnd =
    payload.booking_end ??
    (bookingStart
      ? new Date(bookingStart.getTime() + selected.hours * 60 * 60 * 1000)
      : null);

  return {
    amount: selected.price,
    hours: selected.hours,
    km: selected.km,
    pickup_address: payload.pickup_address ?? null,
    drop_address: payload.drop_address ?? null,
    booking_start: bookingStart,
    booking_end: bookingEnd,
    details: { package_key: selected.key },
  };
}

/**
 * Adds the product's GST to the amount that will be collected.
 * CGST + SGST, or IGST, is copied from the bodyguard, car, or security guard.
 * A product with no GST stays at the taxable amount.
 *
 * @param {string} entityType
 * @param {string} entityId
 * @param {object} stored
 */
async function withEntityGst(entityType, entityId, stored) {
  const model = BOOKABLE_ENTITY_MODEL[entityType];
  const entity = await bookingDao.findById(model, entityId);
  const gst = readGst(entity);
  const label = entityType.replaceAll("_", " ");

  if (gst.invalid) {
    throw new AppError(
      409,
      ErrorCodes.CONFLICT,
      `GST on this ${label} must be CGST + SGST together, or IGST alone`,
    );
  }

  const tax = gstOnAmount(stored.amount, gst);
  const previous =
    stored.details && typeof stored.details === "object" && !Array.isArray(stored.details)
      ? stored.details
      : {};

  return {
    ...stored,
    amount: tax.total,
    cgst: gst.mode === "cgst_sgst" ? tax.cgstAmount : null,
    sgst: gst.mode === "cgst_sgst" ? tax.sgstAmount : null,
    igst: gst.mode === "igst" ? tax.igstAmount : null,
    details: {
      ...previous,
      taxable: tax.taxable,
      gst_mode: gst.mode,
      gst_rate: gst.rate,
      gst_percent: gst.percent,
      cgst_amount: tax.cgstAmount,
      sgst_amount: tax.sgstAmount,
      igst_amount: tax.igstAmount,
      gst_amount: tax.gstAmount,
    },
  };
}

/**
 * @param {object} line
 * @param {{ advance: boolean, percentage: number }} options
 */
async function pricedCharge(line, { advance, percentage }) {
  if (!advance) {
    const priced = line.entity_type === "car" ? await resolveStoredBooking(line) : null;
    const details = {
      ...(priced?.details && typeof priced.details === "object" ? priced.details : {}),
      ...(line.details && typeof line.details === "object" ? line.details : {}),
      gross: line.amount,
    };
    return withEntityGst(line.entity_type, line.entity_id, {
      amount: line.amount,
      hours: priced?.hours ?? line.hours ?? null,
      km: priced?.km ?? line.km ?? null,
      pickup_address: line.pickup_address ?? priced?.pickup_address ?? null,
      drop_address: line.drop_address ?? priced?.drop_address ?? null,
      booking_start: line.booking_start ?? priced?.booking_start ?? null,
      booking_end: line.booking_end ?? priced?.booking_end ?? null,
      days: line.days ?? 1,
      details,
    });
  }

  const base = await resolveStoredBooking(line);
  const lineDetails =
    line.details && typeof line.details === "object" && !Array.isArray(line.details)
      ? line.details
      : {};
  const savedUnit =
    line.wishlist_item_id && Number.isInteger(line.amount) && line.amount > 0
      ? line.amount
      : base.amount;
  const advanced = applyAdvance(
    {
      ...base,
      amount: savedUnit,
      details: {
        ...lineDetails,
        ...(base.details && typeof base.details === "object" ? base.details : {}),
      },
    },
    line.days ?? 1,
    percentage,
  );
  return withEntityGst(line.entity_type, line.entity_id, advanced);
}

/**
 * Payment GST columns are rupee amounts. Each component is the sum of the
 * lines that used it. A component nobody used stays null.
 *
 * @param {object[]} storedList
 */
function sharedPaymentGst(storedList) {
  /** @type {{ cgst: number|null, sgst: number|null, igst: number|null }} */
  const totals = { cgst: null, sgst: null, igst: null };
  for (const key of /** @type {const} */ (["cgst", "sgst", "igst"])) {
    const values = storedList
      .map((row) => row[key])
      .filter((value) => typeof value === "number" && Number.isFinite(value));
    if (values.length) totals[key] = values.reduce((sum, value) => sum + value, 0);
  }
  return totals;
}


/**
 * @param {string} clientId
 * @param {import("zod").infer<typeof import("./booking.validation.js").CreateBookingSchema>} payload
 * @param {{ wishlist_item_id?: string, product_type?: string, details?: object }} [meta]
 * @returns {Promise<import("@prisma/client").Booking>}
 */
export async function createBooking(clientId, payload, meta = {}) {
  await assertBookableEntityExists(payload.entity_type, payload.entity_id);
  await assertProfileUnlockedForBooking(
    clientId,
    payload.entity_type,
    payload.entity_id,
  );
  const percentage = await getBookingPercentage();
  const stored = await pricedCharge(payload, { advance: true, percentage });

  if (meta.wishlist_item_id) {
    const existing = await bookingDao.findByWishlistItemId(meta.wishlist_item_id);
    if (existing && existing.client_id === clientId) {
      if (existing.status !== "pending") {
        throw new AppError(
          409,
          ErrorCodes.CONFLICT,
          "This wishlist item already has a booking",
        );
      }
      return toClientBooking(existing);
    }
  }

  const id = generateBookingId();
  const paymentId = generatePaymentId();
  const cashfreeOrderId = generateCashfreeOrderIdForBooking(id);

  const booking = await bookingDao.createWithPayment({
    payment: {
      id: paymentId,
      client: { connect: { id: clientId } },
      cashfree_order_id: cashfreeOrderId,
      currency: payload.currency ?? "INR",
      amount: stored.amount,
      cgst: stored.cgst,
      sgst: stored.sgst,
      igst: stored.igst,
      status: "pending",
    },
    booking: {
      id,
      client_id: clientId,
      entity_type: payload.entity_type,
      entity_id: payload.entity_id,
      amount: stored.amount,
      cgst: stored.cgst,
      sgst: stored.sgst,
      igst: stored.igst,
      status: "pending",
      hours: stored.hours,
      km: stored.km,
      days: stored.days,
      pickup_address: stored.pickup_address,
      drop_address: stored.drop_address,
      booking_start: stored.booking_start,
      booking_end: stored.booking_end,
      wishlist_item_id: meta.wishlist_item_id ?? null,
      booking_id: await nextBookingCode(),
      details: meta.details ?? stored.details,
    },
    wishlistItemId: meta.wishlist_item_id,
  });

  return toClientBooking(booking);
}

/**
 * Creates one pending Payment and one pending Booking per line, then returns
 * the Cashfree `paymentSessionId` for that payment. Verify / webhook later
 * marks every booking on the payment `confirmed` when paid, otherwise they
 * stay `pending`.
 *
 * @param {string} clientId
 * @param {Array<{
 *   entity_type: string,
 *   entity_id: string,
 *   amount: number,
 *   currency?: string,
 *   hours?: number|null,
 *   booking_start?: Date|null,
 *   booking_end?: Date|null,
 *   wishlist_item_id?: string,
 *   product_type?: string,
 *   details?: object,
 * }>} lines
 * @returns {Promise<{
 *   bookings: object[],
 *   checkout: {
 *     cashfreeOrderId: string,
 *     paymentSessionId: string,
 *     amount: number,
 *     currency: string,
 *     environment: "sandbox"|"production",
 *   },
 * }>}
 */
export async function createPendingBookingsWithPayment(clientId, lines) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "No items to check out");
  }

  for (const line of lines) {
    await assertBookableEntityExists(line.entity_type, line.entity_id);
    await assertProfileUnlockedForBooking(clientId, line.entity_type, line.entity_id);
  }

  const wishlistItemIds = lines
    .map((line) => line.wishlist_item_id)
    .filter(Boolean);
  const existingRows = await bookingDao.findByWishlistItemIds(wishlistItemIds);
  const existingByItemId = new Map(
    existingRows
      .filter((row) => row.client_id === clientId)
      .map((row) => [row.wishlist_item_id, row]),
  );

  const reused = [];
  const newLines = [];
  for (const line of lines) {
    const existing = line.wishlist_item_id
      ? existingByItemId.get(line.wishlist_item_id)
      : null;
    if (existing) {
      if (existing.status === "pending") reused.push(existing);
    } else {
      newLines.push(line);
    }
  }

  if (newLines.length === 0 && reused.length === 0) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "No items to check out");
  }

  const percentage = await getBookingPercentage();
  const pricedByItemId = new Map();
  for (const line of lines) {
    const stored = await pricedCharge(line, { advance: true, percentage });
    pricedByItemId.set(line.wishlist_item_id, { line, stored });
  }

  const payment = reused[0]?.payment ?? null;
  const sharedPayment =
    reused.length > 0 && reused.every((row) => row.payment_id === reused[0].payment_id);

  if (newLines.length === 0 && sharedPayment && payment) {
    const storedList = lines.map((line) => pricedByItemId.get(line.wishlist_item_id).stored);
    const total = storedList.reduce((sum, stored) => sum + stored.amount, 0);
    const gst = sharedPaymentGst(storedList);
    const gstChanged =
      payment.cgst !== gst.cgst || payment.sgst !== gst.sgst || payment.igst !== gst.igst;
    if (payment.amount !== total || gstChanged) {
      const nextOrderId = generateCashfreeOrderIdForBooking(reused[0].id);
      await paymentDao.updateByCashfreeOrderId(payment.cashfree_order_id, {
        amount: total,
        cgst: gst.cgst,
        sgst: gst.sgst,
        igst: gst.igst,
        cashfree_order_id: nextOrderId,
        payment_session_id: null,
        order_expires_at: null,
      });
      for (const row of reused) {
        const priced = pricedByItemId.get(row.wishlist_item_id);
        if (!priced) continue;
        const { stored } = priced;
        await bookingDao.prisma.booking.update({
          where: { id: row.id },
          data: {
            amount: stored.amount,
            cgst: stored.cgst,
            sgst: stored.sgst,
            igst: stored.igst,
            details: stored.details,
          },
        });
        row.amount = stored.amount;
        row.cgst = stored.cgst;
        row.sgst = stored.sgst;
        row.igst = stored.igst;
        row.details = stored.details;
      }
      payment.amount = total;
      payment.cgst = gst.cgst;
      payment.sgst = gst.sgst;
      payment.igst = gst.igst;
    }
    const checkout = await getCheckoutDetails(clientId, reused[0].id);
    return {
      bookings: reused.map(toClientBooking),
      checkout,
    };
  }

  const pricedLines = newLines.map((line) => pricedByItemId.get(line.wishlist_item_id));
  const reusedPriced = reused.map((row) => pricedByItemId.get(row.wishlist_item_id)).filter(Boolean);

  const firstBookingId = newLines.length > 0 ? generateBookingId() : reused[0].id;
  const paymentId = generatePaymentId();
  const cashfreeOrderId = generateCashfreeOrderIdForBooking(firstBookingId);
  const currency = (newLines[0] ?? lines[0]).currency ?? "INR";
  const amount = [...pricedLines, ...reusedPriced].reduce(
    (sum, entry) => sum + entry.stored.amount,
    0,
  );
  const gst = sharedPaymentGst([...pricedLines, ...reusedPriced].map((entry) => entry.stored));

  const bookingCode = await nextBookingCode();
  const bookingLines = [];
  for (let index = 0; index < pricedLines.length; index += 1) {
    const { line, stored } = pricedLines[index];
    bookingLines.push({
      wishlistItemId: line.wishlist_item_id,
      booking: {
        id: index === 0 ? firstBookingId : generateBookingId(),
        client_id: clientId,
        entity_type: line.entity_type,
        entity_id: line.entity_id,
        amount: stored.amount,
        cgst: stored.cgst,
        sgst: stored.sgst,
        igst: stored.igst,
        status: "pending",
        hours: stored.hours ?? null,
        km: stored.km ?? null,
        days: stored.days ?? 1,
        pickup_address: stored.pickup_address ?? null,
        drop_address: stored.drop_address ?? null,
        booking_start: stored.booking_start ?? null,
        booking_end: stored.booking_end ?? null,
        wishlist_item_id: line.wishlist_item_id ?? null,
        booking_id: bookingCode,
        details: stored.details ?? undefined,
      },
    });
  }

  const bookings = await bookingDao.createManyWithPayment({
    payment: {
      id: paymentId,
      client: { connect: { id: clientId } },
      cashfree_order_id: cashfreeOrderId,
      currency,
      amount,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      status: "pending",
    },
    lines: bookingLines,
  });

  for (const row of reused) {
    const priced = pricedByItemId.get(row.wishlist_item_id);
    const stored = priced?.stored;
    await bookingDao.prisma.booking.update({
      where: { id: row.id },
      data: {
        payment_id: paymentId,
        ...(stored
          ? {
              amount: stored.amount,
              cgst: stored.cgst,
              sgst: stored.sgst,
              igst: stored.igst,
              details: stored.details,
            }
          : {}),
      },
    });
    if (stored) {
      row.amount = stored.amount;
      row.cgst = stored.cgst;
      row.sgst = stored.sgst;
      row.igst = stored.igst;
      row.details = stored.details;
    }
  }

  const checkout = await getCheckoutDetails(
    clientId,
    bookings[0]?.id ?? reused[0].id,
  );
  return {
    bookings: [...reused, ...bookings].map(toClientBooking),
    checkout,
  };
}

/**
 * @param {import("zod").infer<typeof import("./booking.validation.js").ListBookingsQuerySchema>} query
 * @param {string} clientId
 * @returns {import("@prisma/client").Prisma.BookingWhereInput}
 */
function buildClientBookingWhere(clientId, query) {
  /** @type {import("@prisma/client").Prisma.BookingWhereInput} */
  const where = { client_id: clientId };

  if (query.entity_type) where.entity_type = query.entity_type;
  if (query.status) where.status = query.status;
  if (query.payment_status) where.payment = { status: query.payment_status };

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { id: { contains: search } },
      { entity_id: { contains: search } },
    ];
  }

  return where;
}

const PRISMA_ENTITY_TYPES = new Set([
  "bodyguard",
  "security_guard",
  "vendor",
  "client",
  "car",
]);

/**
 * @param {string} clientId
 * @param {import("zod").infer<typeof import("./booking.validation.js").ListBookingsQuerySchema>} query
 * @returns {Promise<{
 *   bookings: import("@prisma/client").Booking[];
 *   page: number;
 *   pageSize: number;
 *   total: number;
 *   pageCount: number;
 * }>}
 */
export async function listBookingsForClient(clientId, query) {
  clientId = requireOwnerId(clientId);
  const pageSize = query.limit;

  if (query.entity_type && !PRISMA_ENTITY_TYPES.has(query.entity_type)) {
    return {
      bookings: [],
      page: 1,
      pageSize,
      total: 0,
      pageCount: 1,
    };
  }

  const where = buildClientBookingWhere(clientId, query);
  const total = await bookingDao.countForClient(where);
  const pageCount = total === 0 ? 1 : Math.ceil(total / pageSize);
  const page = Math.min(query.page, pageCount);
  const skip = (page - 1) * pageSize;

  const bookings = await bookingDao.findPageForClient(where, {
    skip,
    take: pageSize,
  });

  return {
    bookings: bookings.map(toClientBooking),
    page,
    pageSize,
    total,
    pageCount,
  };
}

/**
 * Every booking, optionally narrowed by human booking id, invoice number, or row id.
 *
 * @param {import("zod").infer<typeof import("./booking.validation.js").AdminListBookingsQuerySchema>} query
 */
export async function listBookingsForAdmin(query) {
  /** @type {import("@prisma/client").Prisma.BookingWhereInput} */
  const where = {};
  if (query.booking_id) where.booking_id = { contains: query.booking_id };
  if (query.invoice_no) where.invoice_no = { contains: query.invoice_no };
  if (query.id) where.id = { contains: query.id };

  const pageSize = query.limit;
  const total = await bookingDao.countForClient(where);
  const pageCount = total === 0 ? 1 : Math.ceil(total / pageSize);
  const page = Math.min(query.page, pageCount);
  const skip = (page - 1) * pageSize;
  const bookings = await bookingDao.findPageForClient(where, { skip, take: pageSize });

  return {
    bookings: bookings.map(toClientBooking),
    page,
    pageSize,
    total,
    pageCount,
  };
}

/**
 * Full booking plus the client's id and phone. Phone lives on `clients`, not `bookings`.
 *
 * @param {string} bookingId Row id (`bkg_…`), not the human `WF-` booking id.
 */
export async function getBookingForAdmin(bookingId) {
  const booking = await bookingDao.findBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Booking not found");
  }

  const client = booking.client_id
    ? await clientDao.findClientById(booking.client_id)
    : null;

  return {
    ...toClientBooking(booking),
    user_id: client?.id ?? booking.client_id,
    phone: client?.phone ?? null,
    country_code: client?.country_code ?? null,
  };
}

/**
 * Presigned URL for the invoice PDF stored at `Invoices/{booking_id}.pdf`.
 * A customer can download only their own invoice. An admin can download any.
 *
 * @param {string} clientId
 * @param {string} bookingId Row id.
 * @param {boolean} isAdmin
 * @returns {Promise<{ url: string, invoice_no: string, filename: string }>}
 */
export async function getBookingInvoiceDownload(clientId, bookingId, isAdmin) {
  const booking = await bookingDao.findBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Booking not found");
  }
  if (!isAdmin && booking.client_id !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Booking not found");
  }

  const invoiceNo = typeof booking.invoice_no === "string" ? booking.invoice_no.trim() : "";
  const bookingCode = typeof booking.booking_id === "string" ? booking.booking_id.trim() : "";
  if (!invoiceNo || !bookingCode) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Invoice is not ready for this booking");
  }

  const filename = `${invoiceNo.replace(/[^\w.-]+/g, "-")}.pdf`;
  const url = await getInvoiceDownloadUrl(`Invoices/${bookingCode}.pdf`, 3600, {
    filename,
    download: true,
  });

  return { url, invoice_no: invoiceNo, filename };
}

/**
 * @param {string} clientId
 * @param {string} bookingId
 * @returns {Promise<import("@prisma/client").Booking>}
 */
export async function getBookingForClient(clientId, bookingId) {
  clientId = requireOwnerId(clientId);
  const booking = await bookingDao.findBookingById(bookingId);

  if (!booking) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Booking not found");
  }

  if (booking.client_id !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Booking not found");
  }

  return toClientBooking(booking);
}

/**
 * @param {string} clientId
 * @param {string} bookingId
 * @returns {Promise<import("@prisma/client").Booking>}
 */
export async function cancelBookingForClient(clientId, bookingId) {
  const booking = await getBookingForClient(clientId, bookingId);

  if (booking.status !== "pending") {
    throw new AppError(
      409,
      ErrorCodes.CONFLICT,
      "Only pending bookings can be cancelled",
    );
  }

  return toClientBooking(
    await bookingDao.updateBookingById(bookingId, { status: "cancelled" }),
  );
}

/**
 * @param {import("@prisma/client").Payment & { bookings?: import("@prisma/client").Booking[] }} payment
 * @returns {object}
 */
/**
 * One purchased line on a payment. Dates are ISO strings once JSON-encoded.
 *
 * @param {import("@prisma/client").Booking} booking
 */
function toVerifyBooking(booking) {
  const details =
    booking.details && typeof booking.details === "object" && !Array.isArray(booking.details)
      ? booking.details
      : {};
  const snapshot =
    details.snapshot && typeof details.snapshot === "object" && !Array.isArray(details.snapshot)
      ? details.snapshot
      : {};

  return {
    id: booking.id,
    status: booking.status,
    entityType: booking.entity_type ?? null,
    entityId: booking.entity_id ?? null,
    amount: booking.amount,
    hours: booking.hours ?? null,
    km: booking.km ?? null,
    pickupAddress: booking.pickup_address ?? null,
    dropAddress: booking.drop_address ?? null,
    location: typeof details.location === "string" ? details.location : null,
    notes: typeof details.notes === "string" ? details.notes : null,
    packageKey: typeof details.package_key === "string" ? details.package_key : null,
    name: typeof snapshot.name === "string" ? snapshot.name : null,
    label: typeof snapshot.label === "string" ? snapshot.label : null,
    bookingStart: booking.booking_start ?? null,
    bookingEnd: booking.booking_end ?? null,
  };
}

function toVerifyPayload(payment) {
  const bookings = (payment.bookings ?? []).map(toVerifyBooking);
  const booking = bookings[0] ?? null;
  return {
    bookingId: booking?.id ?? null,
    status: booking?.status ?? null,
    paymentStatus: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    entityType: booking?.entityType ?? null,
    entityId: booking?.entityId ?? null,
    hours: booking?.hours ?? null,
    km: booking?.km ?? null,
    bookingStart: booking?.bookingStart ?? null,
    bookingEnd: booking?.bookingEnd ?? null,
    cashfreeOrderId: payment.cashfree_order_id ?? null,
    bookings,
  };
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
 * Creates (or reuses) a Cashfree payment session for checkout.
 *
 * @param {string} clientId
 * @param {string} bookingId
 * @returns {Promise<{
 *   cashfreeOrderId: string;
 *   paymentSessionId: string;
 *   amount: number;
 *   currency: string;
 *   environment: "sandbox"|"production";
 * }>}
 */
// Cashfree sessions are short-lived — pick a window and store the deadline
// alongside the order so you can decide whether a cached session is still usable.
const ORDER_EXPIRY_MINUTES = 20;

export async function getCheckoutDetails(clientId, bookingId) {
  const booking = await getBookingForClient(clientId, bookingId);
  const payment = booking.payment;

  if (!payment) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "Booking has no payment");
  }

  await assertBookableEntityExists(booking.entity_type, booking.entity_id);

  if (booking.status !== "pending" || payment.status === "paid") {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Booking is not pending",
    );
  }

  const sessionStillValid =
    payment.payment_session_id &&
    payment.order_expires_at &&
    new Date(payment.order_expires_at) > new Date();

  if (sessionStillValid) {
    return {
      cashfreeOrderId: payment.cashfree_order_id,
      paymentSessionId: payment.payment_session_id,
      amount: payment.amount,
      currency: payment.currency,
      environment:
        env.CASHFREE_ENV === "production" ? "production" : "sandbox",
    };
  }
  
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const customerPhone = normalizeCustomerPhone(client.phone);
  const customerName =
    [client.first_name, client.last_name].filter(Boolean).join(" ").trim() ||
    "WENS FORCE Client";

  // payment.amount already includes the product GST (CGST + SGST, or IGST).
  const orderAmountRupees = Number(payment.amount);
  if (!Number.isFinite(orderAmountRupees) || orderAmountRupees <= 0) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Invalid booking amount for payment",
    );
  }

  // Cashfree expects ISO 8601 with offset, e.g. "2026-10-01T18:50:00+05:30"
  const expiresAt = new Date(Date.now() + ORDER_EXPIRY_MINUTES * 60 * 1000);
  const orderExpiryTime = formatToCashfreeISOString(expiresAt); // see helper below

  const createOrderRequest = {
    order_id: payment.cashfree_order_id,
    order_amount: orderAmountRupees,
    order_currency: payment.currency || "INR",
    order_expiry_time: orderExpiryTime,
    customer_details: {
      customer_id: clientId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50),
      customer_phone: customerPhone,
      customer_email: client.email?.trim() || "client@wensforce.app",
      customer_name: customerName,
    },
    order_meta: {
      return_url: cashfreePaymentReturnUrl(),
    },
  };

  let cfResponse;
  try {
    cfResponse = await cashfreePg.PGCreateOrder(createOrderRequest);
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

  await paymentDao.savePaymentSession(payment.id, paymentSessionId, expiresAt);

  return {
    cashfreeOrderId: payment.cashfree_order_id,
    paymentSessionId,
    amount: payment.amount,
    currency: payment.currency,
    environment: env.CASHFREE_ENV === "production" ? "production" : "sandbox",
  };
}

// Cashfree requires the +05:30-style offset, not a trailing "Z"
function formatToCashfreeISOString(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const offsetHours = pad(Math.floor(Math.abs(offsetMinutes) / 60));
  const offsetMins = pad(Math.abs(offsetMinutes) % 60);

  return (
    date.getFullYear() +
    "-" + pad(date.getMonth() + 1) +
    "-" + pad(date.getDate()) +
    "T" + pad(date.getHours()) +
    ":" + pad(date.getMinutes()) +
    ":" + pad(date.getSeconds()) +
    sign + offsetHours + ":" + offsetMins
  );
}

/**
 * @param {string} clientId
 * @param {string} bookingId
 * @param {string} paymentSessionId
 * @returns {Promise<void>}
 */
export async function savePaymentSessionId(
  clientId,
  bookingId,
  paymentSessionId,
) {
  const booking = await getBookingForClient(clientId, bookingId);

  if (booking.status !== "pending") {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "Booking is not pending",
    );
  }

  if (!booking.payment_id) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "Booking has no payment");
  }

  await paymentDao.savePaymentSession(booking.payment_id, paymentSessionId);
}

/**
 * Reconcile a payment with Cashfree when it is still pending locally.
 *
 * @param {string} clientId
 * @param {string} cashfreeOrderId
 * @returns {Promise<object>}
 */
export async function verifyPaymentForClient(clientId, cashfreeOrderId) {
  const payment = await paymentDao.findByCashfreeOrderId(cashfreeOrderId, {
    include: PAYMENT_WITH_BOOKINGS,
  });

  if (!payment) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Payment not found");
  }

  if (payment.client_id !== clientId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, "Payment not found");
  }

  if (payment.status === "paid") {
    return toVerifyPayload(payment);
  }

  if (payment.status === "pending") {
    const cfResponse = await cashfreePg.PGFetchOrder(cashfreeOrderId);
    const cfStatus = cfResponse.data?.order_status;

    if (cfStatus === "PAID") {
      const updated = await paymentDao.markPaidByCashfreeOrderId(cashfreeOrderId, {
        cashfree_payment_id:
          cfResponse.data?.cf_order_id ?? payment.cashfree_payment_id,
      });
      queueCheckoutInvoice(cashfreeOrderId);
      return toVerifyPayload(updated);
    }

    if (cfStatus === "EXPIRED" || cfStatus === "TERMINATED") {
      const updated = await paymentDao.markFailedByCashfreeOrderId(
        cashfreeOrderId,
        { cancelBookings: true },
      );
      return toVerifyPayload(updated);
    }
  }

  return toVerifyPayload(payment);
}

/**
 * @param {string} rawBody
 * @param {string|undefined} signature
 * @param {string|undefined} timestamp
 * @returns {Promise<{ cashfreeOrderId?: string }|undefined>}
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

    const existingPayment = await paymentDao.findByCashfreeOrderId(
      cashfreeOrderId,
      { select: { id: true, status: true } },
    );

    if (!existingPayment) {
      const handled = await creditService.handlePaymentWebhookPayload(
        eventType,
        payload,
      );
      if (handled) {
        return;
      }
      throw new AppError(404, ErrorCodes.NOT_FOUND, "Payment not found");
    }

    if (existingPayment.status !== "paid") {
      await paymentDao.markPaidByCashfreeOrderId(cashfreeOrderId, {
        cashfree_payment_id: payload?.data?.payment?.cf_payment_id ?? null,
        payment_method: extractPaymentMethodLabel(
          payload?.data?.payment?.payment_method,
        ),
        cashfree_webhook_payload: payload,
      });
      queueCheckoutInvoice(cashfreeOrderId);
    }
    return { cashfreeOrderId };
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

    const existingPayment = await paymentDao.findByCashfreeOrderId(
      cashfreeOrderId,
      { select: { id: true } },
    );

    if (!existingPayment) {
      const handled = await creditService.handlePaymentWebhookPayload(
        eventType,
        payload,
      );
      if (handled) {
        return;
      }
      throw new AppError(404, ErrorCodes.NOT_FOUND, "Payment not found");
    }

    await paymentDao.markFailedByCashfreeOrderId(cashfreeOrderId, {
      paymentData: { cashfree_webhook_payload: payload },
    });
  }
}
