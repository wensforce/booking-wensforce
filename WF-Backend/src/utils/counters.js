import { prisma } from "../config/db.js";

const TIME_ZONE = "Asia/Kolkata";

/**
 * Atomically increments `counters.value` for `name`, creating the row at 0 first.
 * The returned value is the number just taken.
 *
 * @param {string} name
 * @returns {Promise<number>}
 */
async function nextCounterValue(name) {
  return prisma.$transaction(async (tx) => {
    await tx.counter.upsert({
      where: { name },
      create: { name, value: 0 },
      update: {},
    });
    const row = await tx.counter.update({
      where: { name },
      data: { value: { increment: 1 } },
    });
    return row.value;
  });
}

/**
 * Human booking id. The number is the `counters` row named `booking`, unchanged.
 * A stored value of 1002 becomes WF-1002.
 *
 * @returns {Promise<string>}
 */
async function nextBookingCode() {
  const value = await nextCounterValue("booking");
  return `WF-${value}`;
}

/**
 * Year-wise invoice number. Counter `invoice-2026` restarts each year.
 * First invoice of 2026 is WF/INV/2026/0001.
 *
 * @param {Date} [date]
 * @returns {Promise<string>}
 */
async function nextInvoiceNo(date = new Date()) {
  const year = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
  }).format(date);
  const value = await nextCounterValue(`invoice-${year}`);
  return `WF/INV/${year}/${String(value).padStart(4, "0")}`;
}

export { nextBookingCode, nextInvoiceNo };
