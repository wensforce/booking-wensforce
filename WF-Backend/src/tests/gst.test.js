import { gstOnAmount, gstWriteFromBody, readGst } from "../utils/gst.js";

describe("GST choice", () => {
  test("stores an equal CGST and SGST pair and clears IGST", () => {
    expect(gstWriteFromBody({ gst: { mode: "cgst_sgst", rate: "9" } }, { required: true })).toEqual({
      cgst: "r9",
      sgst: "r9",
      igst: null,
    });
  });

  test("stores IGST and clears the pair", () => {
    expect(gstWriteFromBody({ gst: { mode: "igst", rate: 18 } }, { required: true })).toEqual({
      cgst: null,
      sgst: null,
      igst: "r18",
    });
  });

  test("accepts the 2.5 percent slab", () => {
    expect(gstWriteFromBody({ gst: { mode: "cgst_sgst", rate: 2.5 } }).cgst).toBe("r2_5");
  });

  test("rejects a rate from the other option", () => {
    expect(() => gstWriteFromBody({ gst: { mode: "igst", rate: "9" } }, { required: true })).toThrow(
      /IGST rate/,
    );
  });

  test("requires one option on create", () => {
    expect(() => gstWriteFromBody({}, { required: true })).toThrow(/Choose GST/);
  });
});

describe("GST on the collected amount", () => {
  test("adds 9 percent CGST and 9 percent SGST to the advance", () => {
    const gst = readGst({ cgst: "r9", sgst: "r9", igst: null });
    expect(gstOnAmount(3000, gst)).toEqual({
      taxable: 3000,
      cgstAmount: 270,
      sgstAmount: 270,
      igstAmount: 0,
      gstAmount: 540,
      total: 3540,
    });
  });

  test("adds IGST only", () => {
    const gst = readGst({ cgst: null, sgst: null, igst: "r18" });
    expect(gstOnAmount(3000, gst).total).toBe(3540);
    expect(gst.percent).toBe(18);
  });

  test("leaves the amount unchanged when the product has no GST", () => {
    expect(gstOnAmount(3000, readGst({})).total).toBe(3000);
  });

  test("rejects CGST without an equal SGST", () => {
    expect(readGst({ cgst: "r9", sgst: "r6", igst: null }).invalid).toBe(true);
  });
});
