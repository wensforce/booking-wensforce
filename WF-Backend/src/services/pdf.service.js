import PDFDocument from "pdfkit";
import https from "https";
import http from "http";
import fs from "fs";

/**
 * Fetches a remote image and returns it as a Buffer.
 */
export async function fetchImageBuffer(url, _hops = 0) {
  if (_hops > 5) throw new Error("Too many redirects fetching image");
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https") ? https : http;
    const req = mod.get(url, { timeout: 10000 }, (res) => {
      if (
        res.statusCode === 301 ||
        res.statusCode === 302 ||
        res.statusCode === 307 ||
        res.statusCode === 308
      ) {
        res.resume();
        const loc = res.headers.location;
        if (!loc) return reject(new Error("Redirect with no Location header"));
        const next = loc.startsWith("http") ? loc : new URL(loc, url).href;
        return fetchImageBuffer(next, _hops + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Image fetch failed: HTTP ${res.statusCode}`));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    });
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Image fetch timed out after 10s"));
    });
    req.on("error", reject);
  });
}

/**
 * Resolves an image source (URL or local file path) to a Buffer.
 * Returns null if the source is missing or unreachable.
 */
async function loadImage(source) {
  if (!source) return null;
  try {
    if (source.startsWith("http://") || source.startsWith("https://")) {
      return await fetchImageBuffer(source);
    }
    if (fs.existsSync(source)) {
      return fs.readFileSync(source);
    }
  } catch (err) {
    console.warn(`⚠️  Image not loaded from "${source}": ${err.message}`);
  }
  return null;
}

const BELOW_TWENTY = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/**
 * @param {number} n
 * @returns {string}
 */
function twoDigits(n) {
  if (n < 20) return BELOW_TWENTY[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]}-${BELOW_TWENTY[one]}` : TENS[ten];
}

/**
 * @param {number} n
 * @returns {string}
 */
function threeDigits(n) {
  if (n < 100) return twoDigits(n);
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  return rest
    ? `${BELOW_TWENTY[hundred]} Hundred ${twoDigits(rest)}`
    : `${BELOW_TWENTY[hundred]} Hundred`;
}

/**
 * @param {number} amount
 * @returns {string}
 */
function indianNumberWords(n) {
  let value = Math.floor(Math.abs(n));
  if (value === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(value / 10000000);
  if (crore) parts.push(`${indianNumberWords(crore)} Crore`);
  value %= 10000000;
  const lakh = Math.floor(value / 100000);
  if (lakh) parts.push(`${threeDigits(lakh)} Lakh`);
  value %= 100000;
  const thousand = Math.floor(value / 1000);
  if (thousand) parts.push(`${threeDigits(thousand)} Thousand`);
  value %= 1000;
  if (value) parts.push(threeDigits(value));
  return parts.join(" ");
}

function rupeesInWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0));
  return `Indian Rupee ${indianNumberWords(n)} Only`;
}

/**
 * Indian grouping with two decimals, matching a printed tax invoice.
 * @param {number} amount
 * @param {{ symbol?: boolean }} [opts]
 * @returns {string}
 */
function formatMoney(amount, opts = {}) {
  const value = Number(amount);
  const negative = Number.isFinite(value) && value < 0;
  const abs = Math.abs(Number.isFinite(value) ? value : 0);
  const [intPart, dec] = abs.toFixed(2).split(".");
  const grouped =
    intPart.length <= 3
      ? intPart
      : `${intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${intPart.slice(-3)}`;
  return `${negative ? "-" : ""}${opts.symbol ? "Rs. " : ""}${grouped}.${dec}`;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function formatPercent(value) {
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate === 0) return "";
  const label = Number.isInteger(rate) ? String(rate) : String(rate);
  return `${label}%`;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function rateLabel(value) {
  const rate = Number(value);
  if (!Number.isFinite(rate)) return "";
  return Number.isInteger(rate) ? String(rate) : String(rate);
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function formatInvoiceDate(value) {
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * @param {Array<{ cgstAmount?: number, sgstAmount?: number, igstAmount?: number }>} lineItems
 */
function taxColumns(lineItems) {
  const hasPair = lineItems.some((item) => (item.cgstAmount || 0) > 0 || (item.sgstAmount || 0) > 0);
  const hasIgst = lineItems.some((item) => (item.igstAmount || 0) > 0);
  return {
    cgst: hasPair || !hasIgst,
    sgst: hasPair || !hasIgst,
    igst: hasIgst,
  };
}

/**
 * Generates an invoice PDF entirely in memory.
 * Returns a Buffer — no file system used.
 *
 * Layout follows a standard Indian tax invoice: company block, bill-to and
 * ship-to, a line table with GST rate and amount columns, amount in words,
 * bank details, and the company stamp in place of an authorised signature.
 *
 * @param {Object}  invoice
 * @param {string}  invoice.invoiceNumber
 * @param {string}  invoice.invoiceDate
 * @param {string}  [invoice.dueDate]
 * @param {string}  [invoice.terms]
 * @param {string}  [invoice.bookingNumber]
 * @param {string}  [invoice.placeOfSupply]
 * @param {Object}  invoice.customer
 * @param {Object}  [invoice.shipTo]
 * @param {Object}  invoice.company
 * @param {Array}   invoice.lineItems
 * @param {Array}   [invoice.discounts]
 * @param {number}  [invoice.totalAmount]
 * @param {number}  [invoice.amountPaid]
 * @param {number}  [invoice.balanceDue]
 * @param {string[]} [invoice.termsAndConditions]
 * @returns {Promise<Buffer>}
 */
async function generateInvoicePDF(invoice) {
  const {
    invoiceNumber,
    invoiceDate,
    dueDate,
    terms = "Due on Receipt",
    bookingNumber,
    placeOfSupply = "",
    customer,
    shipTo,
    company,
    lineItems,
    discounts = [],
    totalAmount,
    amountPaid,
    balanceDue,
    termsAndConditions = [],
  } = invoice;

  const [logoBuffer, stampBuffer] = await Promise.all([
    loadImage(company.logo),
    loadImage(company.stampImage),
  ]);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 0, size: "A4" });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const INK = "#111111";
    const MUTED = "#444444";
    const LINE = "#222222";
    const RULE = "#666666";
    const HEAD = "#f3f3f3";
    const PW = 595.28;
    const L = 24;
    const R = PW - 24;
    const W = R - L;
    const PAGE_BOTTOM = 800;
    let pageNo = 1;

    const strokeLine = () => {
      doc.strokeColor(LINE).lineWidth(0.6);
    };

    const finishPage = () => {
      doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(String(pageNo), L, 818, {
        width: W,
        align: "right",
        lineBreak: false,
      });
    };

    const nextPage = () => {
      finishPage();
      doc.addPage();
      pageNo += 1;
    };

    const flags = taxColumns(lineItems);
    const columns = [];
    const pushCol = (col) => {
      columns.push(col);
    };
    pushCol({ key: "no", label: "#", w: 22, align: "center" });
    pushCol({ key: "item", label: "Item & Description", w: 0, align: "left" });
    pushCol({ key: "qty", label: "Qty", w: 38, align: "right" });
    pushCol({ key: "rate", label: "Rate", w: 58, align: "right" });
    if (flags.cgst) pushCol({ key: "cgst", label: "CGST", w: 82, split: true });
    if (flags.sgst) pushCol({ key: "sgst", label: "SGST", w: 82, split: true });
    if (flags.igst) pushCol({ key: "igst", label: "IGST", w: 82, split: true });
    pushCol({ key: "amount", label: "Amount", w: 68, align: "right" });
    const fixed = columns.reduce((sum, col) => sum + col.w, 0);
    const itemCol = columns.find((col) => col.key === "item");
    itemCol.w = W - fixed;
    let cursorX = L;
    for (const col of columns) {
      col.x = cursorX;
      if (col.split) {
        col.sub = [
          { label: "%", x: cursorX, w: 28 },
          { label: "Amt", x: cursorX + 28, w: col.w - 28 },
        ];
      }
      cursorX += col.w;
    }

    const HEAD_H = 30;
    const drawTableHeader = (y) => {
      doc.rect(L, y, W, HEAD_H).fill(HEAD);
      strokeLine();
      doc.rect(L, y, W, HEAD_H).stroke();
      for (const col of columns) {
        if (col.x !== L) {
          doc.moveTo(col.x, y).lineTo(col.x, y + HEAD_H).stroke();
        }
        doc.fillColor(INK).font("Helvetica-Bold");
        if (col.sub) {
          const mid = y + 15;
          doc.moveTo(col.x, mid).lineTo(col.x + col.w, mid).stroke();
          doc.moveTo(col.sub[1].x, mid).lineTo(col.sub[1].x, y + HEAD_H).stroke();
          doc.fontSize(7.5).text(col.label, col.x, y + 3, {
            width: col.w,
            align: "center",
            lineBreak: false,
          });
          doc.fontSize(7).text("%", col.sub[0].x, mid + 3, {
            width: col.sub[0].w,
            align: "center",
            lineBreak: false,
          });
          doc.text("Amt", col.sub[1].x, mid + 3, {
            width: col.sub[1].w - 4,
            align: "right",
            lineBreak: false,
          });
        } else {
          doc.fontSize(7.5).text(col.label, col.x + 3, y + 11, {
            width: col.w - 6,
            align: col.key === "item" ? "left" : "center",
            lineBreak: false,
          });
        }
      }
      return y + HEAD_H;
    };

    const measureRow = (item) => {
      doc.font("Helvetica-Bold").fontSize(8);
      const nameH = doc.heightOfString(item.name || "", { width: itemCol.w - 8 });
      let descH = 0;
      if (item.description) {
        doc.font("Helvetica").fontSize(7);
        descH = doc.heightOfString(item.description, { width: itemCol.w - 8 }) + 3;
      }
      return Math.max(26, nameH + descH + 10);
    };

    const cell = (value, x, y, w, align) => {
      doc.text(value == null ? "" : String(value), x + 2, y, {
        width: w - 4,
        align,
        lineBreak: false,
      });
    };

    // Header
    const HDR_TOP = 18;
    if (logoBuffer) {
      doc.image(logoBuffer, L, HDR_TOP, { fit: [58, 58] });
    }
    const textX = logoBuffer ? L + 66 : L;
    const textW = 300;
    doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(company.name, textX, HDR_TOP, {
      width: textW,
    });
    let companyY = doc.y + 2;
    doc.font("Helvetica").fontSize(7.5).fillColor(INK);
    const companyLines = [
      company.address,
      company.gstin ? `GSTIN ${company.gstin}` : "",
      company.mobile || "",
      company.email || "",
      company.website || "",
    ].filter(Boolean);
    for (const line of companyLines) {
      doc.text(line, textX, companyY, { width: textW });
      companyY = doc.y + 1;
    }

    doc.font("Helvetica-Bold").fontSize(18).fillColor(INK).text("INVOICE", L, HDR_TOP + 8, {
      width: W,
      align: "right",
      lineBreak: false,
    });
    if (placeOfSupply) {
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(INK)
        .text(`Place Of Supply  :  ${placeOfSupply}`, textX + textW + 8, HDR_TOP + 40, {
          width: R - (textX + textW + 8),
          align: "right",
          lineBreak: false,
        });
    }

    let y = Math.max(companyY, HDR_TOP + 58) + 8;
    doc.moveTo(L, y).lineTo(R, y).strokeColor(RULE).lineWidth(0.7).stroke();
    y += 8;

    const meta = [
      ["Invoice No.", invoiceNumber],
      bookingNumber ? ["Booking No.", bookingNumber] : null,
      ["Invoice Date", formatInvoiceDate(invoiceDate)],
      ["Terms", terms],
      ["Due Date", formatInvoiceDate(dueDate || invoiceDate)],
    ].filter(Boolean);
    for (const [label, value] of meta) {
      doc.font("Helvetica").fontSize(8).fillColor(INK).text(label, L, y, {
        width: 78,
        lineBreak: false,
      });
      doc.text(":", L + 82, y, { lineBreak: false });
      doc.font("Helvetica-Bold").text(value || "", L + 94, y, {
        width: 250,
        lineBreak: false,
      });
      y += 12;
    }
    y += 4;
    doc.moveTo(L, y).lineTo(R, y).strokeColor(RULE).lineWidth(0.7).stroke();
    y += 8;

    const partyLines = (party) => {
      if (!party) return [];
      return [party.name, party.address, party.mobile ? `Tel: ${party.mobile}` : "", party.email, party.gstin ? `GSTIN: ${party.gstin}` : ""]
        .filter(Boolean);
    };
    const billLines = partyLines(customer);
    const shipLines = partyLines(shipTo || customer);
    const half = W / 2;
    doc.font("Helvetica").fontSize(8);
    const blockHeight = (lines) =>
      lines.reduce((sum, line) => sum + doc.heightOfString(line, { width: half - 16 }) + 1, 0);
    const boxH = Math.max(blockHeight(billLines), blockHeight(shipLines), 36) + 22;
    strokeLine();
    doc.rect(L, y, W, boxH).stroke();
    doc.moveTo(L + half, y).lineTo(L + half, y + boxH).stroke();
    doc.font("Helvetica-Bold").fontSize(8).fillColor(INK).text("Bill To", L + 6, y + 5, {
      width: half - 12,
      lineBreak: false,
    });
    doc.text("Ship To", L + half + 6, y + 5, { width: half - 12, lineBreak: false });
    let billY = y + 18;
    doc.font("Helvetica").fontSize(8).fillColor(INK);
    billLines.forEach((line, index) => {
      doc.font(index === 0 ? "Helvetica-Bold" : "Helvetica").text(line, L + 6, billY, {
        width: half - 14,
      });
      billY = doc.y + 1;
    });
    let shipY = y + 18;
    shipLines.forEach((line, index) => {
      doc.font(index === 0 ? "Helvetica-Bold" : "Helvetica").text(line, L + half + 6, shipY, {
        width: half - 14,
      });
      shipY = doc.y + 1;
    });
    y += boxH + 10;

    y = drawTableHeader(y);

    const paintRowEdges = (top, height) => {
      strokeLine();
      doc.rect(L, top, W, height).stroke();
      for (const col of columns) {
        if (col.x === L) continue;
        doc.moveTo(col.x, top).lineTo(col.x, top + height).stroke();
        if (col.sub) {
          doc.moveTo(col.sub[1].x, top).lineTo(col.sub[1].x, top + height).stroke();
        }
      }
    };

    lineItems.forEach((item, index) => {
      const rowH = measureRow(item);
      if (y + rowH > PAGE_BOTTOM) {
        nextPage();
        y = 28;
        y = drawTableHeader(y);
      }
      const rowTop = y;
      paintRowEdges(rowTop, rowH);
      const textY = rowTop + 5;
      doc.fillColor(INK).font("Helvetica").fontSize(8);
      const colByKey = Object.fromEntries(columns.map((col) => [col.key, col]));
      cell(String(index + 1), colByKey.no.x, textY, colByKey.no.w, "center");
      doc.font("Helvetica-Bold").fontSize(8).text(item.name || "", colByKey.item.x + 4, textY, {
        width: colByKey.item.w - 8,
      });
      if (item.description) {
        doc.font("Helvetica").fontSize(7).fillColor(MUTED).text(item.description, colByKey.item.x + 4, doc.y + 1, {
          width: colByKey.item.w - 8,
        });
      }
      doc.fillColor(INK).font("Helvetica").fontSize(8);
      const qty = Number(item.quantity) || 0;
      const rate = item.rate != null ? Number(item.rate) : Number(item.unitPrice) || 0;
      const lineAmount = item.amount != null ? Number(item.amount) : qty * rate;
      cell(qty.toFixed(2), colByKey.qty.x, textY, colByKey.qty.w, "right");
      cell(formatMoney(rate), colByKey.rate.x, textY, colByKey.rate.w, "right");
      const taxCell = (key, rateValue, amountValue) => {
        const col = colByKey[key];
        if (!col) return;
        cell(formatPercent(rateValue), col.sub[0].x, textY, col.sub[0].w, "center");
        cell(amountValue ? formatMoney(amountValue) : "", col.sub[1].x, textY, col.sub[1].w, "right");
      };
      taxCell("cgst", item.cgstRate, item.cgstAmount);
      taxCell("sgst", item.sgstRate, item.sgstAmount);
      taxCell("igst", item.igstRate, item.igstAmount);
      cell(formatMoney(lineAmount), colByKey.amount.x, textY, colByKey.amount.w, "right");
      y = rowTop + rowH;
    });

    if (!lineItems.length) {
      paintRowEdges(y, 24);
      doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("No items", L + 8, y + 7);
      y += 24;
    }

    const subtotal = lineItems.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const rate = item.rate != null ? Number(item.rate) : Number(item.unitPrice) || 0;
      const lineAmount = item.amount != null ? Number(item.amount) : qty * rate;
      return sum + lineAmount;
    }, 0);
    const discountTotal = discounts.reduce((sum, discount) => sum + Number(discount.amount || 0), 0);

    /** @type {Map<string, { label: string, amount: number }>} */
    const taxGroups = new Map();
    const addTax = (kind, rate, amount) => {
      const value = Number(amount) || 0;
      if (!value) return;
      const labelRate = rateLabel(rate);
      const key = `${kind}|${labelRate}`;
      const current = taxGroups.get(key);
      const label = labelRate ? `${kind}${labelRate} (${labelRate}%)` : kind;
      if (current) current.amount += value;
      else taxGroups.set(key, { label, amount: value });
    };
    for (const item of lineItems) {
      addTax("CGST", item.cgstRate, item.cgstAmount);
      addTax("SGST", item.sgstRate, item.sgstAmount);
      addTax("IGST", item.igstRate, item.igstAmount);
    }
    const taxRows = [...taxGroups.values()];
    const taxTotal = taxRows.reduce((sum, row) => sum + row.amount, 0);
    const computedTotal = subtotal - discountTotal + taxTotal;
    const total =
      totalAmount != null && !Number.isNaN(Number(totalAmount))
        ? Number(totalAmount)
        : computedTotal;
    const paid = amountPaid != null && !Number.isNaN(Number(amountPaid)) ? Number(amountPaid) : null;
    const due =
      balanceDue != null && !Number.isNaN(Number(balanceDue))
        ? Number(balanceDue)
        : paid != null
          ? total - paid
          : total;

    const summary = [
      { label: "Sub Total", value: formatMoney(subtotal) },
      ...discounts.map((discount) => ({
        label: discount.label,
        value: `- ${formatMoney(discount.amount)}`,
      })),
      ...taxRows.map((row) => ({ label: row.label, value: formatMoney(row.amount) })),
      { label: "Total", value: formatMoney(total, { symbol: true }), bold: true },
    ];
    if (paid != null) {
      summary.push({ label: "Amount Paid", value: formatMoney(paid, { symbol: true }) });
    }
    summary.push({
      label: "Balance Due",
      value: formatMoney(due, { symbol: true }),
      bold: true,
      shade: true,
    });

    const summaryH = summary.length * 18;
    const leftNotes = [];
    leftNotes.push("Total In Words");
    leftNotes.push(rupeesInWords(total));
    if (company.bank) {
      leftNotes.push("In favor of:");
      leftNotes.push(company.bank.accountName || company.name);
      if (company.bank.accountNumber) leftNotes.push(`Account No.: ${company.bank.accountNumber}`);
      if (company.bank.ifsc) leftNotes.push(`IFSC: ${company.bank.ifsc}`);
      if (company.bank.branch) leftNotes.push(`Branch: ${company.bank.branch}`);
      if (company.bank.note) leftNotes.push(`(${company.bank.note})`);
    }
    if (termsAndConditions.length) {
      leftNotes.push("Terms & Conditions");
      termsAndConditions.forEach((line) => leftNotes.push(`- ${line}`));
    }
    const notesW = W * 0.56;
    doc.font("Helvetica").fontSize(8);
    const notesH = leftNotes.reduce((sum, line) => sum + doc.heightOfString(line, { width: notesW - 8 }) + 3, 16);
    const blockH = Math.max(notesH, summaryH + (stampBuffer ? 108 : 12));
    if (y + 16 + blockH > PAGE_BOTTOM) {
      nextPage();
      y = 28;
    }
    y += 14;

    const notesX = L;
    let notesY = y;
    const writeNote = (line, bold) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8).fillColor(INK).text(line, notesX, notesY, {
        width: notesW - 8,
      });
      notesY = doc.y + 2;
    };
    writeNote("Total In Words", true);
    writeNote(rupeesInWords(total), true);
    notesY += 6;
    if (company.bank) {
      writeNote("In favor of:", true);
      writeNote(company.bank.accountName || company.name, true);
      if (company.bank.accountNumber) writeNote(`Account No.: ${company.bank.accountNumber}`, false);
      if (company.bank.ifsc) writeNote(`IFSC: ${company.bank.ifsc}`, false);
      if (company.bank.branch) writeNote(`Branch: ${company.bank.branch}`, false);
      if (company.bank.note) writeNote(`(${company.bank.note})`, false);
      notesY += 6;
    }
    if (termsAndConditions.length) {
      writeNote("Terms & Conditions", true);
      termsAndConditions.forEach((line) => writeNote(`- ${line}`, false));
    }

    const boxX = L + notesW;
    const boxW = R - boxX;
    let sy = y;
    summary.forEach((row) => {
      if (row.shade) doc.rect(boxX, sy, boxW, 18).fill(HEAD);
      strokeLine();
      doc.moveTo(boxX, sy).lineTo(boxX + boxW, sy).stroke();
      doc
        .font(row.bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(row.bold ? 9 : 8)
        .fillColor(INK)
        .text(row.label, boxX + 6, sy + 4, { width: boxW * 0.48, lineBreak: false });
      doc.text(row.value, boxX, sy + 4, { width: boxW - 6, align: "right", lineBreak: false });
      sy += 18;
    });
    strokeLine();
    doc.rect(boxX, y, boxW, sy - y).stroke();

    if (stampBuffer) {
      const stampSize = 92;
      doc.image(stampBuffer, boxX + (boxW - stampSize) / 2, sy + 10, {
        fit: [stampSize, stampSize],
      });
    }

    finishPage();
    doc.end();
  });
}

export { generateInvoicePDF };
