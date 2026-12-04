import { prisma } from "../../config/db.js";
import { sendWhatsAppTemplate } from "../../utils/whatsapp-notification.js";

const TEMPLATE_NAME = "wf_client_app_booking_confirmation";
const TEAM_TEMPLATE_NAME = "wf_client_app_booking_notify_team2";
const TIME_ZONE = "Asia/Kolkata";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function labelize(value) {
  const text = readText(value).replace(/[_-]+/g, " ");
  if (!text) return "";
  if (text.length <= 3) return text.toUpperCase();
  return text.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * @param {number} amount
 * @returns {string}
 */
function formatRupees(amount) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatDate(date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatDateTime(date) {
  const day = formatDate(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `${day}, ${time}`;
}

/**
 * @param {import("@prisma/client").Booking} booking
 * @returns {string}
 */
function daysLabel(booking) {
  const details =
    booking.details && typeof booking.details === "object" && !Array.isArray(booking.details)
      ? booking.details
      : {};
  const days = Number(booking.days ?? details.days ?? 1);
  const count = Number.isInteger(days) && days > 0 ? days : 1;
  const word = count === 1 ? "1 Day" : `${count} Days`;
  if (!booking.booking_start) return word;

  const start = new Date(booking.booking_start);
  const end = new Date(start.getTime() + (count - 1) * 24 * 60 * 60 * 1000);
  const range =
    count === 1 ? formatDate(start) : `${formatDate(start)}–${formatDate(end)}`;
  return `${word} (${range})`;
}

/**
 * @param {unknown} address
 * @returns {string}
 */
function cityFromAddress(address) {
  if (!address || typeof address !== "object" || Array.isArray(address)) return "";
  return readText(address.current_city);
}

/**
 * @param {import("@prisma/client").Car|null} car
 * @param {import("@prisma/client").Booking} booking
 * @returns {{ name: string, details: string, city: string }}
 */
function carCopy(car, booking) {
  const hours = booking.hours;
  const km = booking.km;
  const kind = [labelize(car?.category), labelize(car?.sub_category)]
    .filter(Boolean)
    .join(" ");
  const packageBit =
    hours && km ? ` – ${hours} Hrs / ${km} Km per Day` : "";
  const name = `${kind || readText(car?.car_name) || "Car"} with Chauffeur${packageBit}`;

  const details = [
    [readText(car?.car_name), readText(car?.car_model)].filter(Boolean).join(", "),
    "Professional chauffeur. Extra hrs/km billed as per rate card. Tolls and parking extra.",
    booking.pickup_address ? `Pickup: ${booking.pickup_address}.` : "",
    booking.drop_address ? `Drop: ${booking.drop_address}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    name,
    details,
    city: readText(car?.city),
  };
}

/**
 * @param {import("@prisma/client").Bodyguard|null} bodyguard
 * @param {import("@prisma/client").Booking} booking
 * @returns {{ name: string, details: string, city: string }}
 */
function bodyguardCopy(bodyguard, booking) {
  const who = readText(bodyguard?.codename) || readText(bodyguard?.name) || "Bodyguard";
  const shift = booking.hours ? `${booking.hours} Hrs` : labelize(bodyguard?.category) || "Protection";
  const name = `${who} – ${shift}`;
  const kind = [labelize(bodyguard?.category), labelize(bodyguard?.sub_category)]
    .filter(Boolean)
    .join(" ");
  const experience = readText(bodyguard?.experience);
  const details = [
    kind ? `${kind} protection.` : "Personal protection.",
    experience ? `${experience} experience.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    name,
    details,
    city: cityFromAddress(bodyguard?.current_address),
  };
}

/**
 * Car name, or a bodyguard codename. Nothing else from the booking.
 *
 * @param {import("@prisma/client").Booking} booking
 * @param {{ label: string }} product
 * @returns {string}
 */
function productLabel(booking, product) {
  return product.label || labelize(booking.entity_type) || "Service";
}

/**
 * Two bodyguards become "Bodyguards" once, not "Bodyguard, Bodyguard".
 *
 * @param {string} type
 * @param {number} count
 * @returns {string}
 */
function typeLabel(type, count) {
  if (count < 2 || type.endsWith("s")) return type;
  return `${type}s`;
}

/**
 * One confirmation for the checkout. The template variables are
 * customer_name, service_city, date_time, no_of_days, booking_amount,
 * product_name, and product_type.
 *
 * @param {import("@prisma/client").Client} client
 * @param {import("@prisma/client").Payment} payment
 * @param {Array<{ booking: import("@prisma/client").Booking, product: { label: string, city: string, type: string } }>} items
 * @returns {Record<string, string>}
 */
function templateParams(client, payment, items) {
  const customerName =
    [readText(client.first_name), readText(client.last_name)].filter(Boolean).join(" ") ||
    "Customer";
  const cities = [...new Set(items.map((item) => item.product.city).filter(Boolean))];
  const starts = items
    .map((item) => item.booking.booking_start)
    .filter(Boolean)
    .map((value) => new Date(value));
  const dayLabels = [...new Set(items.map((item) => daysLabel(item.booking)))];
  const typeCounts = new Map();
  for (const item of items) {
    const type = item.product.type;
    if (!type) continue;
    typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1);
  }
  const names = items
    .map((item) => productLabel(item.booking, item.product))
    .filter(Boolean);

  return {
    customer_name: customerName,
    service_city: cities.join(", ") || readText(client.city) || "To be confirmed",
    date_time: starts.length
      ? formatDateTime(new Date(Math.min(...starts.map((date) => date.getTime()))))
      : "To be confirmed",
    no_of_days: dayLabels.join(", "),
    booking_amount: formatRupees(payment.amount),
    product_name: names.join(", ") || "Service",
    product_type:
      [...typeCounts.entries()].map(([type, count]) => typeLabel(type, count)).join(", ") ||
      "Service",
  };
}

/**
 * Team alert. `role_type` is Admin for both sales ops and admin.
 * Variables match `wf_client_app_booking_notify_team2`.
 *
 * @param {import("@prisma/client").Client} client
 * @param {import("@prisma/client").Payment} payment
 * @param {Array<{ booking: import("@prisma/client").Booking, product: { label: string, city: string, type: string } }>} items
 * @returns {Record<string, string>}
 */
function teamTemplateParams(client, payment, items) {
  const shared = templateParams(client, payment, items);
  const bookingIds = [
    ...new Set(items.map((item) => readText(item.booking.booking_id)).filter(Boolean)),
  ];

  return {
    role_type: "Admin",
    customer_name: shared.customer_name,
    booking_id: bookingIds.join(", ") || "-",
    customer_number: formatCustomerNumber(client),
    service_city: shared.service_city,
    date_time: shared.date_time,
    no_of_days: shared.no_of_days,
    booking_amount: shared.booking_amount,
    product_name: shared.product_name,
    product_type: shared.product_type,
  };
}

/**
 * @param {import("@prisma/client").Client} client
 * @returns {string}
 */
function formatCustomerNumber(client) {
  const digits = readText(client.phone).replace(/\D/g, "");
  if (!digits) return "-";
  const codeDigits = (readText(client.country_code) || "91").replace(/\D/g, "") || "91";
  const hasCountryCode = digits.length === codeDigits.length + 10 && digits.startsWith(codeDigits);
  const local = hasCountryCode ? digits.slice(codeDigits.length) : digits;
  return `+${codeDigits} ${local}`;
}

/**
 * `sales_ops` and `admin` store one or more phones, separated by commas.
 *
 * @param {string|null|undefined} value
 * @returns {string[]}
 */
function phonesFromUtility(value) {
  return String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * @param {string} phone
 * @returns {string}
 */
function phoneKey(phone) {
  return phone.replace(/\D/g, "");
}

/**
 * Sales ops and admin contacts from the utility table.
 *
 * @returns {Promise<string[]>}
 */
async function staffPhones() {
  const rows = await prisma.utility.findMany({
    where: { item: { in: ["sales_ops", "admin"] } },
  });
  const seen = new Set();
  const phones = [];
  for (const row of rows) {
    for (const phone of phonesFromUtility(row.value)) {
      const key = phoneKey(phone);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      phones.push(phone);
    }
  }
  return phones;
}

/**
 * @param {string} cashfreeOrderId
 * @param {string} to
 * @param {string} audience
 * @param {string} templateName
 * @param {Record<string, string>} params
 * @returns {Promise<void>}
 */
async function sendConfirmation(cashfreeOrderId, to, audience, templateName, params) {
  const result = await sendWhatsAppTemplate({
    to,
    templateName,
    templateParams: params,
  });
  if (!result.success) {
    console.error("[booking-confirmation] was not sent", {
      cashfreeOrderId,
      to,
      audience,
      error: result.error,
      response: result.data ?? null,
    });
  }
}

/**
 * Sends the client confirmation, then `wf_client_app_booking_notify_team2`
 * to every sales_ops and admin number in the utility table.
 * Verify passes `req.user.mobileNumber`. The webhook uses the client's phone.
 *
 * @param {string} cashfreeOrderId
 * @param {string|null|undefined} [phone]
 * @returns {Promise<void>}
 */
export async function sendBookingConfirmationMessages(cashfreeOrderId, phone) {
  const payment = await prisma.payment.findUnique({
    where: { cashfree_order_id: cashfreeOrderId },
    include: { client: true, bookings: true },
  });

  if (!payment || payment.status !== "paid" || !payment.client) {
    console.error("WhatsApp skipped: payment is not paid", cashfreeOrderId);
    return;
  }

  const customerPhone = readText(phone) || readText(payment.client.phone);

  /** @type {Array<{ booking: import("@prisma/client").Booking, product: { label: string, city: string, type: string } }>} */
  const items = [];

  for (const booking of payment.bookings) {
    if (booking.status !== "confirmed") {
      console.error("WhatsApp skipped: booking is not confirmed", booking.id, booking.status);
      continue;
    }

    if (booking.entity_type === "car" && booking.entity_id) {
      const car = await prisma.car.findUnique({ where: { id: booking.entity_id } });
      const copy = carCopy(car, booking);
      items.push({
        booking,
        product: {
          label: readText(car?.car_name) || copy.name,
          city: copy.city,
          type: "Car",
        },
      });
      continue;
    }

    if (booking.entity_type === "bodyguard" && booking.entity_id) {
      const bodyguard = await prisma.bodyguard.findUnique({
        where: { id: booking.entity_id },
      });
      const copy = bodyguardCopy(bodyguard, booking);
      items.push({
        booking,
        product: {
          label: readText(bodyguard?.codename) || readText(bodyguard?.name) || "Bodyguard",
          city: copy.city,
          type: "Bodyguard",
        },
      });
      continue;
    }

    if (booking.entity_type === "security_guard") {
      items.push({
        booking,
        product: { label: "Security Guard", city: "", type: "Security Guard" },
      });
      continue;
    }

    items.push({
      booking,
      product: {
        label: labelize(booking.entity_type) || "Service",
        city: "",
        type: labelize(booking.entity_type) || "Service",
      },
    });
  }

  if (!items.length) {
    console.error("WhatsApp skipped: no confirmed bookings", cashfreeOrderId);
    return;
  }

  const params = templateParams(payment.client, payment, items);

  if (customerPhone) {
    await sendConfirmation(
      cashfreeOrderId,
      customerPhone,
      "customer",
      TEMPLATE_NAME,
      params,
    );
  } else {
    console.error("WhatsApp skipped: no customer phone number", cashfreeOrderId);
  }

  const staff = await staffPhones();
  if (!staff.length) {
    console.error("WhatsApp skipped: no sales_ops or admin numbers", cashfreeOrderId);
    return;
  }

  const teamParams = teamTemplateParams(payment.client, payment, items);
  for (const staffPhone of staff) {
    await sendConfirmation(
      cashfreeOrderId,
      staffPhone,
      "staff",
      TEAM_TEMPLATE_NAME,
      teamParams,
    );
  }
}
