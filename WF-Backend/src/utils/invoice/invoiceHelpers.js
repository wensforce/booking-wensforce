/**
 * Whole rupees, Indian grouping. Amounts on Payment and Booking are rupees.
 * @param {number} amount
 * @returns {string}
 */
function formatRupees(amount) {
  const value = Math.round(Number(amount) || 0);
  const sign = value < 0 ? "-" : "";
  const digits = String(Math.abs(value));
  const grouped =
    digits.length <= 3
      ? digits
      : `${digits
          .slice(0, -3)
          .replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${digits.slice(-3)}`;
  return `${sign}₹${grouped}`;
}

/**
 * Helvetica (built into PDFKit) has no ₹ glyph, so the PDF spells rupees out.
 * @param {number} amount
 * @returns {string}
 */
function formatRupeesForPdf(amount) {
  return formatRupees(amount).replace("₹", "Rs. ");
}

export { formatRupees, formatRupeesForPdf };
