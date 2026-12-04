import { AppError, ErrorCodes } from "./AppError.js";

/** Percent slabs stored for CGST and SGST. Both columns get the same slab. */
export const CGST_SGST_RATES = ["2.5", "6", "9", "14"];

/** Percent slabs stored for IGST. */
export const IGST_RATES = ["5", "12", "18", "28"];

/** @type {Record<string, "r2_5"|"r6"|"r9"|"r14">} */
const CGST_SGST_PRISMA = {
  "2.5": "r2_5",
  6: "r6",
  9: "r9",
  14: "r14",
};

/** @type {Record<string, "r5"|"r12"|"r18"|"r28">} */
const IGST_PRISMA = {
  5: "r5",
  12: "r12",
  18: "r18",
  28: "r28",
};

/** @type {Record<string, number>} */
const PRISMA_PERCENT = {
  r2_5: 2.5,
  r6: 6,
  r9: 9,
  r14: 14,
  r5: 5,
  r12: 12,
  r18: 18,
  r28: 28,
};

/**
 * @param {unknown} value
 * @returns {string}
 */
function rateKey(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const asNumber = Number(trimmed);
  if (!Number.isFinite(asNumber)) return "";
  return String(asNumber);
}

/**
 * @param {unknown} value
 * @returns {number|null}
 */
function percentOf(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && Object.prototype.hasOwnProperty.call(PRISMA_PERCENT, value)) {
    return PRISMA_PERCENT[value];
  }
  const key = rateKey(value);
  if (!key) return null;
  const parsed = Number(key);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * @param {number|null} percent
 * @returns {string|null}
 */
function percentLabel(percent) {
  return percent == null ? null : String(percent);
}

const EMPTY_GST = {
  mode: /** @type {null} */ (null),
  rate: /** @type {null} */ (null),
  percent: 0,
  cgst: /** @type {null} */ (null),
  sgst: /** @type {null} */ (null),
  igst: /** @type {null} */ (null),
  invalid: false,
  prisma: { cgst: null, sgst: null, igst: null },
};

/**
 * Read GST already stored on a product, booking, or payment.
 * CGST and SGST are one option and must be equal. IGST is the other option.
 * An empty row is valid and means no GST. A mixed or unequal row is invalid.
 *
 * @param {object|null|undefined} record
 */
export function readGst(record) {
  const cgst = percentOf(record?.cgst);
  const sgst = percentOf(record?.sgst);
  const igst = percentOf(record?.igst);
  const hasPair = cgst != null || sgst != null;
  const hasIgst = igst != null;

  if (!hasPair && !hasIgst) return { ...EMPTY_GST, prisma: { cgst: null, sgst: null, igst: null } };

  if (hasPair && hasIgst) {
    return { ...EMPTY_GST, invalid: true };
  }

  if (hasIgst) {
    const prisma = IGST_PRISMA[String(igst)];
    if (!prisma) return { ...EMPTY_GST, invalid: true };
    return {
      mode: "igst",
      rate: String(igst),
      percent: igst,
      cgst: null,
      sgst: null,
      igst: String(igst),
      invalid: false,
      prisma: { cgst: null, sgst: null, igst: prisma },
    };
  }

  const pair = CGST_SGST_PRISMA[String(cgst)];
  if (cgst == null || sgst == null || cgst !== sgst || !pair) {
    return { ...EMPTY_GST, invalid: true };
  }

  return {
    mode: "cgst_sgst",
    rate: String(cgst),
    percent: cgst + sgst,
    cgst: String(cgst),
    sgst: String(sgst),
    igst: null,
    invalid: false,
    prisma: { cgst: pair, sgst: pair, igst: null },
  };
}

/**
 * The create/update choice: one of the two tax options, with a percent from that option's enum.
 *
 * `{ mode: "cgst_sgst", rate: "9" }` stores 9 on both CGST and SGST.
 * `{ mode: "igst", rate: "18" }` stores 18 on IGST and clears the pair.
 *
 * @param {object} body
 * @param {{ required?: boolean }} [options]
 * @returns {{ cgst: string|null, sgst: string|null, igst: string|null }|null}
 */
export function gstWriteFromBody(body, { required = false } = {}) {
  const hasGst = body && typeof body === "object" && Object.prototype.hasOwnProperty.call(body, "gst");
  if (!hasGst) {
    if (!required) return null;
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Choose GST: CGST + SGST, or IGST",
    );
  }

  const gst = body.gst;
  if (!gst || typeof gst !== "object" || Array.isArray(gst)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "gst must be an object");
  }

  const mode = typeof gst.mode === "string" ? gst.mode.trim() : "";
  const rate = rateKey(gst.rate);

  if (mode === "cgst_sgst") {
    const prisma = CGST_SGST_PRISMA[rate];
    if (!prisma) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        `CGST and SGST rate must be one of: ${CGST_SGST_RATES.join(", ")}`,
      );
    }
    return { cgst: prisma, sgst: prisma, igst: null };
  }

  if (mode === "igst") {
    const prisma = IGST_PRISMA[rate];
    if (!prisma) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        `IGST rate must be one of: ${IGST_RATES.join(", ")}`,
      );
    }
    return { cgst: null, sgst: null, igst: prisma };
  }

  throw new AppError(
    400,
    ErrorCodes.VALIDATION_ERROR,
    "gst.mode must be cgst_sgst or igst",
  );
}

/**
 * GST rupees on a whole-rupee taxable amount. Each tax component is rounded
 * to the nearest rupee, then added to the taxable amount.
 *
 * @param {number} taxable
 * @param {ReturnType<typeof readGst>} gst
 */
export function gstOnAmount(taxable, gst) {
  const base = Math.round(Number(taxable));
  if (!Number.isInteger(base) || base < 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "Taxable amount must be a whole number of rupees");
  }

  if (!gst || gst.invalid) {
    throw new AppError(409, ErrorCodes.CONFLICT, "Stored GST is invalid");
  }

  if (!gst.mode) {
    return {
      taxable: base,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      gstAmount: 0,
      total: base,
    };
  }

  const cgstPercent = gst.mode === "cgst_sgst" ? Number(gst.rate) : 0;
  const sgstPercent = cgstPercent;
  const igstPercent = gst.mode === "igst" ? Number(gst.rate) : 0;
  const cgstAmount = Math.round((base * cgstPercent) / 100);
  const sgstAmount = Math.round((base * sgstPercent) / 100);
  const igstAmount = Math.round((base * igstPercent) / 100);
  const gstAmount = cgstAmount + sgstAmount + igstAmount;

  return {
    taxable: base,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmount,
    total: base + gstAmount,
  };
}

/**
 * Replace Prisma enum names with percent strings and a `gst` choice.
 *
 * @param {object|null|undefined} record
 */
export function withApiGst(record) {
  if (!record || typeof record !== "object") return record;
  const gst = readGst(record);
  const { cgst: _cgst, sgst: _sgst, igst: _igst, ...rest } = record;
  return {
    ...rest,
    cgst: percentLabel(percentOf(record.cgst)),
    sgst: percentLabel(percentOf(record.sgst)),
    igst: percentLabel(percentOf(record.igst)),
    gst: gst.mode
      ? { mode: gst.mode, rate: gst.rate, percent: gst.percent }
      : null,
  };
}
