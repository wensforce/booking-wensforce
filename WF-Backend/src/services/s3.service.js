import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3, S3_BUCKET } from "../utils/s3/s3.client.js";

/**
 * Saves an invoice PDF privately. The caller chooses the key, for example
 * `Invoices/WF-10482.pdf`.
 *
 * @param {Buffer} pdfBuffer
 * @param {string} s3Key
 * @param {string} invoiceNumber
 * @returns {Promise<string>}
 */
async function uploadInvoiceToS3(pdfBuffer, s3Key, invoiceNumber) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: s3Key,
    Body: pdfBuffer,
    ContentType: "application/pdf",
    Metadata: {
      invoiceNumber: String(invoiceNumber).replace(/[^\x20-\x7E]/g, ""),
      uploadedAt: new Date().toISOString(),
    },
  });

  await s3.send(command);
  return s3Key;
}

/**
 * Generates a temporary presigned URL for downloading an invoice.
 * The URL expires after `expiresIn` seconds (default: 1 hour).
 *
 * @param {string} s3Key       - the stored object key
 * @param {number} expiresIn   - seconds until URL expires (default 3600)
 * @param {{ filename?: string, download?: boolean }} [options]
 * @returns {Promise<string>}  - presigned download URL
 */
async function getInvoiceDownloadUrl(s3Key, expiresIn = 3600, options = {}) {
  const filename = options.filename || s3Key.split("/").pop();
  const disposition = options.download ? "attachment" : "inline";
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: s3Key,
    ResponseContentDisposition: `${disposition}; filename="${filename}"`,
  });

  return getSignedUrl(s3, command, { expiresIn });
}

export { uploadInvoiceToS3, getInvoiceDownloadUrl };
