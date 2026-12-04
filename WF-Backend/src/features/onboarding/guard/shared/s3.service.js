import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl as awsGetSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { env } from "../../../../config/env.js";

// ─── S3 client ───────────────────────────────────────────────────────────────

const s3 = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = env.AWS_S3_BUCKET;

// ─── Sharp presets ───────────────────────────────────────────────────────────

const PRESETS = {
  profile: { width: 800, height: 800, quality: 85 }, // profile photo
  gallery: { width: 1200, height: 1200, quality: 85 }, // bodyguard gallery
  certificate: { width: 1500, height: null, quality: 90 }, // cert scan — preserve ratio
};

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Run buffer through Sharp.
 * Images  → resized + converted to WebP.
 * PDFs    → passed through untouched (Sharp cannot handle PDFs).
 *
 * @param {Buffer}           buffer
 * @param {string}           mimeType
 * @param {keyof PRESETS}    preset
 * @returns {Promise<{ buffer: Buffer, ext: string, contentType: string }>}
 */
async function processBuffer(buffer, mimeType, preset) {
  if (!IMAGE_MIMES.has(mimeType)) {
    return { buffer, ext: "pdf", contentType: "application/pdf" };
  }

  const { width, height, quality } = PRESETS[preset] ?? PRESETS.profile;

  const processed = await sharp(buffer)
    .resize(width, height, { fit: "inside", withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  return { buffer: processed, ext: "webp", contentType: "image/webp" };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Upload a file to S3.
 *
 * Images are resized + converted to WebP via Sharp before upload.
 * PDFs are uploaded as-is.
 * Extension is appended to keyPrefix AFTER Sharp processing.
 *
 * @param {Buffer}        rawBuffer   Raw multer buffer
 * @param {string}        mimeType    MIME type from multer (e.g. 'image/jpeg')
 * @param {string}        keyPrefix   S3 key WITHOUT extension — use s3Keys.* helpers
 * @param {keyof PRESETS} [preset]    Sharp resize preset (default: 'profile')
 * @returns {Promise<string>}         Final S3 key — this is what gets stored in DB
 */
export async function uploadToS3(
  rawBuffer,
  mimeType,
  keyPrefix,
  preset = "profile",
) {
  const { buffer, ext, contentType } = await processBuffer(
    rawBuffer,
    mimeType,
    preset,
  );
  const s3Key = `${keyPrefix}.${ext}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: s3Key,
      Body: buffer,
      ContentType: contentType,
    }),
  );

  return s3Key; // ← stored in DB, never the full URL
}

/**
 * Generate a pre-signed GET URL for a private S3 object.
 *
 * Default TTL: 15 minutes — enough for one frontend render cycle.
 * Never expose raw S3 keys to the client; always go through this.
 *
 * @param {string}  s3Key             S3 object key from DB
 * @param {number}  [expiresIn=900]   Validity in seconds
 * @returns {Promise<string>}         Pre-signed URL
 */
export async function getSignedUrl(s3Key, expiresIn = 900) {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: s3Key });
  return awsGetSignedUrl(s3, command, { expiresIn });
}

/**
 * Resolve multiple S3 keys → pre-signed URLs in parallel.
 * Returns { [s3Key]: signedUrl }.
 *
 * @param {string[]} keys
 * @param {number}   [expiresIn=900]
 * @returns {Promise<Record<string, string>>}
 */
export async function getSignedUrls(keys, expiresIn = 900) {
  const pairs = await Promise.all(
    keys.map(async (key) => [key, await getSignedUrl(key, expiresIn)]),
  );
  return Object.fromEntries(pairs);
}

/**
 * Delete an object from S3.
 * Call this before re-uploading (e.g. guard re-submits a certificate).
 *
 * @param {string} s3Key
 */
export async function deleteFromS3(s3Key) {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: s3Key }));
}

// ─── Key builders ─────────────────────────────────────────────────────────────
// Consistent S3 key structure across the whole codebase.
// Extension is NOT included here — uploadToS3() appends it after Sharp.

const ts = () => Date.now();

export const s3Keys = {
  // ── Bodyguard
  bodyguardProfile: (id) => `bodyguards/${id}/profile_${ts()}`,
  bodyguardPhoto: (id) => `bodyguards/${id}/photos/${ts()}`,
  bodyguardCert: (id, skillSlug) =>
    `bodyguards/${id}/certificates/${skillSlug}_${ts()}`,

  // ── Security Guard
  sgProfile: (id) => `security-guards/${id}/profile_${ts()}`,
  sgCert: (id, skillSlug) =>
    `security-guards/${id}/certificates/${skillSlug}_${ts()}`,

  // ── Vendor
  vendorProfile: (id) => `vendors/${id}/profile_${ts()}`,

  // ── Client
  clientProfile: (id) => `clients/${id}/profile_${ts()}`,

  // ── KYC  (used by kyc.service.js)
  kycPan: (type, id) => `kyc/${type}/${id}/pan_${ts()}`,
  kycAadhaarFront: (type, id) => `kyc/${type}/${id}/aadhaar_front_${ts()}`,
  kycAadhaarBack: (type, id) => `kyc/${type}/${id}/aadhaar_back_${ts()}`,
};
