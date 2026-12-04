import { prisma } from "../config/db.js";
import { generateInvoicePDF } from "./pdf.service.js";
import { getInvoiceDownloadUrl, uploadInvoiceToS3 } from "./s3.service.js";
import { sendBookingInvoiceTemplate } from "../utils/whatsapp-notification.js";
import { nextBookingCode, nextInvoiceNo } from "../utils/counters.js";
import { formatRupeesForPdf } from "../utils/invoice/invoiceHelpers.js";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(__dirname, "../../assets");
const TIME_ZONE = "Asia/Kolkata";

/** GST place-of-supply codes. Keys are lowercase state names. */
const GST_STATE_CODES = {
  "jammu and kashmir": "01",
  "himachal pradesh": "02",
  punjab: "03",
  chandigarh: "04",
  uttarakhand: "05",
  haryana: "06",
  delhi: "07",
  rajasthan: "08",
  "uttar pradesh": "09",
  bihar: "10",
  sikkim: "11",
  "arunachal pradesh": "12",
  nagaland: "13",
  manipur: "14",
  mizoram: "15",
  tripura: "16",
  meghalaya: "17",
  assam: "18",
  "west bengal": "19",
  jharkhand: "20",
  odisha: "21",
  orissa: "21",
  chhattisgarh: "22",
  "madhya pradesh": "23",
  gujarat: "24",
  "dadra and nagar haveli and daman and diu": "26",
  maharashtra: "27",
  karnataka: "29",
  goa: "30",
  lakshadweep: "31",
  kerala: "32",
  "tamil nadu": "33",
  puducherry: "34",
  "andaman and nicobar islands": "35",
  telangana: "36",
  "andhra pradesh": "37",
  ladakh: "38",
};

const COMPANY = {
  name: "WENS FORCE INTERNATIONAL PVT. LTD.",
  address:
    "Office No. 89, Level 2/1, 2nd Floor, Empire Building, Dr Dadabhai Naoroji Rd, opposite Chhatrapati Shivaji Maharaj Terminus, Azad Maidan, Fort, Mumbai, Maharashtra 400001, India",
  gstin: "27AAECW0573B1ZK",
  mobile: "7304607954",
  email: "secure@wensforce.com",
  website: "https://wensforce.com",
  logo: path.join(ASSETS, "logo.png"),
  stampImage: path.join(ASSETS, "stamp.png"),
  bank: {
    accountName: "WENS FORCE INTERNATIONAL PRIVATE LIMITED",
    accountNumber: "0051616274",
    ifsc: "KKBK0001379",
    branch: "Fort Branch",
    note: "IFSC code consists of '0' (zero) only",
  },
};

class InvoiceServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>}
 */
function asObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return /** @type {Record<string, unknown>} */ (value);
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function formatDate(value) {
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * @param {import("@prisma/client").Client} client
 * @returns {string}
 */
function customerName(client) {
  return [text(client.first_name), text(client.last_name)].filter(Boolean).join(" ") || "Customer";
}

/**
 * @param {import("@prisma/client").Client} client
 * @returns {string|null}
 */
function customerPhone(client) {
  const phone = text(client.phone);
  if (!phone) return null;
  const code = text(client.country_code);
  if (!code || phone.startsWith("+")) return phone;
  return `${code} ${phone}`;
}

/**
 * Client has city / state / pincode / country. There is no street line.
 * @param {import("@prisma/client").Client} client
 * @returns {string|null}
 */
function customerAddress(client) {
  const place = [text(client.city), text(client.state), text(client.pincode)]
    .filter(Boolean)
    .join(", ");
  const country = text(client.country);
  const address = [place, country].filter(Boolean).join(", ");
  return address || null;
}

/**
 * One shared service address becomes Ship To. Mixed locations stay on the bill-to address.
 * @param {import("@prisma/client").Booking[]} bookings
 * @param {string|null} billTo
 * @returns {string|null}
 */
function shipToAddress(bookings, billTo) {
  const places = [
    ...new Set(
      bookings
        .map((booking) => {
          const details = asObject(booking.details);
          return (
            text(booking.pickup_address) ||
            text(details.pickup_address) ||
            text(details.location) ||
            ""
          );
        })
        .filter(Boolean),
    ),
  ];
  if (places.length === 1) return places[0];
  return billTo;
}

/**
 * @param {import("@prisma/client").Booking} booking
 * @param {object|undefined} wishlistItem
 * @returns {string}
 */
function productTitle(booking, wishlistItem) {
  const snapshot = asObject(asObject(booking.details).snapshot);
  const snapshotName = text(snapshot.name);
  if (snapshotName && snapshotName !== "Wishlist item") return snapshotName;

  const catalogName = text(wishlistItem?.product?.name);
  if (catalogName) return catalogName;

  if (booking.entity_type === "car") return "Car with chauffeur";
  if (booking.entity_type === "bodyguard") return "Bodyguard";
  if (booking.entity_type === "security_guard") return "Security guard";
  return "Booking";
}

/**
 * GST state code for the place-of-supply line. Unknown states are printed as-is.
 * @param {unknown} state
 * @returns {string}
 */
function placeOfSupply(state) {
  const name = text(state);
  if (!name) return "Maharashtra (27)";
  const code = GST_STATE_CODES[name.toLowerCase()];
  return code ? `${name} (${code})` : name;
}

/**
 * Taxable value is the amount before GST. `booking.amount` already includes GST.
 * @param {import("@prisma/client").Booking} booking
 */
function lineTax(booking) {
  const details = asObject(booking.details);
  const cgstAmount = rupees(booking.cgst);
  const sgstAmount = rupees(booking.sgst);
  const igstAmount = rupees(booking.igst);
  const charged = rupees(booking.amount);
  const storedTaxable = Number(details.taxable);
  const taxable = Number.isFinite(storedTaxable)
    ? storedTaxable
    : Math.max(0, charged - cgstAmount - sgstAmount - igstAmount);
  const mode = text(details.gst_mode);
  const storedRate = details.gst_rate;

  /** @type {number|null} */
  let cgstRate = null;
  /** @type {number|null} */
  let sgstRate = null;
  /** @type {number|null} */
  let igstRate = null;

  if (mode === "igst" || (igstAmount > 0 && !cgstAmount && !sgstAmount)) {
    igstRate = rateNumber(storedRate) ?? rateFromAmounts(igstAmount, taxable);
  } else if (mode === "cgst_sgst" || cgstAmount > 0 || sgstAmount > 0) {
    cgstRate = rateNumber(storedRate) ?? rateFromAmounts(cgstAmount, taxable);
    sgstRate = cgstRate;
  }

  return { taxable, cgstAmount, sgstAmount, igstAmount, cgstRate, sgstRate, igstRate };
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function rupees(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

/**
 * @param {unknown} value
 * @returns {number|null}
 */
function rateNumber(value) {
  if (value == null || value === "") return null;
  const rate = Number(value);
  return Number.isFinite(rate) ? rate : null;
}

/**
 * @param {number} tax
 * @param {number} taxable
 * @returns {number|null}
 */
function rateFromAmounts(tax, taxable) {
  if (!tax || !taxable) return null;
  return Math.round((tax / taxable) * 10000) / 100;
}

/**
 * One checkout line. Rate and amount are the taxable value. GST is separate.
 *
 * @param {import("@prisma/client").Booking} booking
 * @param {object|undefined} wishlistItem
 */
function toLineItem(booking, wishlistItem) {
  const details = asObject(booking.details);
  const snapshot = asObject(details.snapshot);
  const lines = [];

  const catalog = [text(wishlistItem?.category?.name), text(wishlistItem?.sub_category?.name)]
    .filter(Boolean)
    .join(" | ");
  const label = text(snapshot.label);
  if (catalog) lines.push(catalog);
  else if (label && label !== text(snapshot.name)) lines.push(label);

  if (booking.entity_type === "car" && booking.hours && booking.km) {
    lines.push(`${booking.hours} hrs / ${booking.km} km per day`);
  } else if (booking.hours) {
    lines.push(`${booking.hours} hrs`);
  }

  const storedDays = Number(booking.days ?? details.days);
  const days = Number.isInteger(storedDays) && storedDays > 0 ? storedDays : 1;
  const start = booking.booking_start ? formatDate(booking.booking_start) : "";
  const end = booking.booking_end ? formatDate(booking.booking_end) : "";
  const dayWord = days === 1 ? "1 day" : `${days} days`;
  if (start && end && start !== end) lines.push(`${dayWord} | ${start} - ${end}`);
  else if (start) lines.push(`${dayWord} | ${start}`);
  else lines.push(dayWord);

  const pickup = text(booking.pickup_address) || text(details.pickup_address);
  const drop = text(booking.drop_address) || text(details.drop_address);
  if (pickup) lines.push(`Pickup: ${pickup}`);
  if (drop) lines.push(`Drop: ${drop}`);

  const location = text(details.location) || text(wishlistItem?.location);
  if (location) lines.push(`Location: ${location}`);

  const notes = text(details.notes) || text(wishlistItem?.notes);
  if (notes) lines.push(notes);

  const perDay = Number(details.per_day);
  const gross = Number(details.gross);
  const percentage = Number(details.booking_percentage);
  if (Number.isFinite(perDay) && Number.isFinite(gross) && Number.isFinite(percentage)) {
    lines.push(
      `Package ${formatRupeesForPdf(perDay)}/day | gross ${formatRupeesForPdf(gross)} | advance ${percentage}%`,
    );
  }

  const tax = lineTax(booking);
  const storedQty = Number(wishlistItem?.quantity);
  const quantity =
    Number.isInteger(storedQty) && storedQty > 1 && tax.taxable % storedQty === 0
      ? storedQty
      : 1;
  if (Number.isInteger(storedQty) && storedQty > 1 && quantity === 1) {
    lines.unshift(`Quantity: ${storedQty}`);
  }

  return {
    name: productTitle(booking, wishlistItem),
    description: lines.join("\n"),
    quantity,
    rate: quantity ? tax.taxable / quantity : tax.taxable,
    amount: tax.taxable,
    cgstRate: tax.cgstRate,
    cgstAmount: tax.cgstAmount,
    sgstRate: tax.sgstRate,
    sgstAmount: tax.sgstAmount,
    igstRate: tax.igstRate,
    igstAmount: tax.igstAmount,
  };
}

/**
 * @param {string} cashfreeOrderId
 */
async function loadPaidCheckout(cashfreeOrderId) {
  const payment = await prisma.payment.findUnique({
    where: { cashfree_order_id: cashfreeOrderId },
    select: {
      id: true,
      cashfree_order_id: true,
      amount: true,
      status: true,
      paid_at: true,
      client: {
        select: {
          first_name: true,
          last_name: true,
          email: true,
          country_code: true,
          phone: true,
          city: true,
          state: true,
          country: true,
          pincode: true,
        },
      },
      bookings: {
        orderBy: { created_at: "asc" },
        select: {
          id: true,
          booking_id: true,
          invoice_no: true,
          status: true,
          entity_type: true,
          wishlist_item_id: true,
          amount: true,
          hours: true,
          km: true,
          days: true,
          pickup_address: true,
          drop_address: true,
          booking_start: true,
          booking_end: true,
          details: true,
          cgst: true,
          sgst: true,
          igst: true,
        },
      },
    },
  });

  if (!payment) {
    throw new InvoiceServiceError(
      "PAYMENT_NOT_FOUND",
      `Payment not found: ${cashfreeOrderId}`,
    );
  }

  if (payment.status !== "paid") {
    throw new InvoiceServiceError(
      "PAYMENT_NOT_PAID",
      `Invoice can only be generated for a paid checkout (current: ${payment.status})`,
    );
  }

  if (!payment.bookings.length) {
    throw new InvoiceServiceError(
      "NO_BOOKINGS",
      "This checkout has no bookings to put on the invoice",
    );
  }

  if (!payment.client) {
    throw new InvoiceServiceError("NO_CUSTOMER", "This checkout has no client");
  }

  const wishlistIds = payment.bookings
    .map((booking) => booking.wishlist_item_id)
    .filter(Boolean);

  const wishlistItems = wishlistIds.length
    ? await prisma.wishlistItem.findMany({
        where: { id: { in: wishlistIds } },
        select: {
          id: true,
          quantity: true,
          location: true,
          notes: true,
          product: { select: { name: true } },
          category: { select: { name: true } },
          sub_category: { select: { name: true } },
        },
      })
    : [];

  const wishlistById = new Map(wishlistItems.map((item) => [item.id, item]));

  return { payment, wishlistById };
}

/**
 * Indian grouping without the rupee sign. The WhatsApp template already prints ₹.
 *
 * @param {number} amount
 * @returns {string}
 */
function formatInvoiceAmount(amount) {
  return Number(amount || 0).toLocaleString("en-IN");
}

/**
 * One invoice for a paid checkout. Every product row keeps its own `id`,
 * and they all share one booking id, one invoice number, and one PDF.
 * The invoice number is stored only after WhatsApp accepts the message.
 *
 * @param {string} cashfreeOrderId
 */
async function generateAndSendCheckoutInvoice(cashfreeOrderId) {
  const { payment, wishlistById } = await loadPaidCheckout(cashfreeOrderId);
  const bookings = payment.bookings.filter(
    (booking) => !booking.status || booking.status === "confirmed",
  );
  if (!bookings.length) {
    throw new InvoiceServiceError(
      "NO_BOOKINGS",
      "This checkout has no confirmed bookings to invoice",
    );
  }

  const sharedInvoice = text(bookings.find((booking) => text(booking.invoice_no))?.invoice_no);
  if (sharedInvoice && bookings.every((booking) => booking.invoice_no === sharedInvoice)) {
    return {
      paymentId: payment.id,
      cashfreeOrderId: payment.cashfree_order_id,
      bookingCode: text(bookings[0].booking_id),
      invoiceNo: sharedInvoice,
      skipped: true,
    };
  }

  let bookingCode = text(bookings.find((booking) => text(booking.booking_id))?.booking_id);
  if (!bookingCode) {
    bookingCode = await nextBookingCode();
  }
  const rowsNeedingCode = bookings
    .filter((booking) => booking.booking_id !== bookingCode)
    .map((booking) => booking.id);
  if (rowsNeedingCode.length) {
    await prisma.booking.updateMany({
      where: { id: { in: rowsNeedingCode } },
      data: { booking_id: bookingCode },
    });
  }

  const invoiceNo = sharedInvoice || (await nextInvoiceNo());
  const lineItems = bookings.map((booking) =>
    toLineItem(booking, wishlistById.get(booking.wishlist_item_id)),
  );
  const amount = Number(payment.amount);
  const invoiceDate = (payment.paid_at ?? new Date()).toISOString();

  const billTo = customerAddress(payment.client);
  const pdfBuffer = await generateInvoicePDF({
    invoiceNumber: invoiceNo,
    invoiceDate,
    dueDate: invoiceDate,
    terms: "Due on Receipt",
    bookingNumber: bookingCode,
    placeOfSupply: placeOfSupply(payment.client.state),
    customer: {
      name: customerName(payment.client),
      email: text(payment.client.email) || null,
      mobile: customerPhone(payment.client),
      address: billTo,
    },
    shipTo: {
      name: customerName(payment.client),
      address: shipToAddress(bookings, billTo),
    },
    company: COMPANY,
    lineItems,
    discounts: [],
    totalAmount: amount,
    amountPaid: amount,
    balanceDue: 0,
    termsAndConditions: [
      "This invoice covers the booking described above.",
      "Services are offered under https://wensforce.com/disclaimer-terms-of-services/",
    ],
  });

  const s3Key = `Invoices/${bookingCode}.pdf`;
  await uploadInvoiceToS3(pdfBuffer, s3Key, invoiceNo);
  const mediaUrl = await getInvoiceDownloadUrl(s3Key, 3600);

  await sendBookingInvoiceTemplate({
    countryCode: payment.client.country_code,
    phone: payment.client.phone,
    mediaUrl,
    filename: `${bookingCode}.pdf`,
    placeholders: [
      text(payment.client.first_name) || "Customer",
      bookingCode,
      invoiceNo,
      formatInvoiceAmount(amount),
    ],
  });

  await prisma.booking.updateMany({
    where: { id: { in: bookings.map((booking) => booking.id) }, invoice_no: null },
    data: { invoice_no: invoiceNo },
  });

  return {
    paymentId: payment.id,
    cashfreeOrderId: payment.cashfree_order_id,
    bookingCode,
    invoiceNo,
    s3Key,
    amount,
    lineCount: lineItems.length,
    skipped: false,
  };
}

export { generateAndSendCheckoutInvoice, InvoiceServiceError };
