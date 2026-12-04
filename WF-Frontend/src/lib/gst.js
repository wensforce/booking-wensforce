/** CGST and SGST share one slab. IGST is the other option. */
export const CGST_SGST_RATES = ["2.5", "6", "9", "14"];
export const IGST_RATES = ["5", "12", "18", "28"];

/**
 * @param {unknown} record
 * @returns {{ mode: "cgst_sgst"|"igst", rate: string }|null}
 */
export function readGst(record) {
  if (!record || typeof record !== "object") return null;

  const choice = record.gst;
  if (
    choice &&
    typeof choice === "object" &&
    (choice.mode === "cgst_sgst" || choice.mode === "igst") &&
    choice.rate != null &&
    String(choice.rate).trim()
  ) {
    return { mode: choice.mode, rate: String(choice.rate) };
  }

  const text = (value) => (value == null || value === "" ? "" : String(value));
  const igst = text(record.igst);
  const cgst = text(record.cgst);
  const sgst = text(record.sgst);
  if (igst && !cgst && !sgst) return { mode: "igst", rate: igst };
  if (cgst && cgst === sgst && !igst) return { mode: "cgst_sgst", rate: cgst };
  return null;
}

/**
 * GST on the rupee amount that will actually be collected.
 * Each component is rounded to the nearest rupee, matching the booking API.
 *
 * @param {number|null|undefined} taxable
 * @param {{ mode: string, rate: string }|null|undefined} gst
 * @returns {{ gstAmount: number, total: number }|null}
 */
export function gstOnAmount(taxable, gst) {
  if (taxable == null || !gst) return null;
  const base = Math.round(Number(taxable));
  const rate = Number(gst.rate);
  if (!Number.isInteger(base) || base < 0 || !Number.isFinite(rate)) return null;

  if (gst.mode === "cgst_sgst") {
    const part = Math.round((base * rate) / 100);
    return { gstAmount: part * 2, total: base + part * 2 };
  }
  if (gst.mode === "igst") {
    const igstAmount = Math.round((base * rate) / 100);
    return { gstAmount: igstAmount, total: base + igstAmount };
  }
  return null;
}

/**
 * @param {{ mode?: string, rate?: string }|null|undefined} gst
 * @returns {string}
 */
export function gstLabel(gst) {
  if (!gst?.mode || gst.rate == null || gst.rate === "") return "";
  if (gst.mode === "igst") return `IGST (${gst.rate}%)`;
  if (gst.mode === "cgst_sgst") return `CGST (${gst.rate}%) + SGST (${gst.rate}%)`;
  return "";
}

/**
 * GST stored on a booking, from `gst` or from the checkout details.
 *
 * @param {object|null|undefined} booking
 * @returns {{ label: string, amount: number|null }|null}
 */
/**
 * Whole rupees stored on a booking or payment GST column.
 *
 * @param {unknown} value
 * @returns {number|null}
 */
function rupeeAmount(value) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  return null;
}

export function bookingGstSummary(booking) {
  const details =
    booking?.details && typeof booking.details === "object" && !Array.isArray(booking.details)
      ? booking.details
      : {};
  const cgst = rupeeAmount(booking?.cgst);
  const sgst = rupeeAmount(booking?.sgst);
  const igst = rupeeAmount(booking?.igst);
  const hasAmounts = cgst != null || sgst != null || igst != null;
  const gst = details.gst_mode
    ? { mode: details.gst_mode, rate: String(details.gst_rate ?? "") }
    : null;
  const label =
    gstLabel(gst) ||
    (igst != null && cgst == null && sgst == null
      ? "IGST"
      : cgst != null || sgst != null
        ? "CGST + SGST"
        : "");
  if (!label) return null;
  const columnTotal = (cgst ?? 0) + (sgst ?? 0) + (igst ?? 0);
  const detailAmount = Number(details.gst_amount);
  const amount =
    hasAmounts && columnTotal > 0
      ? columnTotal
      : Number.isFinite(detailAmount)
        ? detailAmount
        : hasAmounts
          ? columnTotal
          : null;
  return { label, amount };
}
