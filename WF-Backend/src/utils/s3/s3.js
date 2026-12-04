import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env.js";
import { s3, S3_BUCKET } from "./s3.client.js";

export { s3, S3_BUCKET } from "./s3.client.js";

/**
 * Direct object URL (no signature). Only valid if the bucket/object is public.
 * Bodyguard photos use {@link resolveSignedUrl} instead (private bucket).
 *
 * @param {string | null | undefined} key
 * @returns {string | null}
 */
export function resolvePublicUrl(key) {
  if (!key) return null;
  return `https://${S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`;
}

/**
 * Presigned GET URL — for Bodyguards/Blurred/ and Bodyguards/Unblurred/ keys.
 *
 * @param {string | null | undefined} key
 * @param {number} [expiresInSeconds=3600]
 * @returns {Promise<string | null>}
 */
export async function resolveSignedUrl(key, expiresInSeconds = 3600) {
  if (!key) return null;
  const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key });
  return getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
}
