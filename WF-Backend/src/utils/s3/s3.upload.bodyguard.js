// utils/uploadBodyguardPhoto.js
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";
import { s3, S3_BUCKET } from "./s3.client.js";

/**
 * Uploads a real photo + generates/uploads its blurred variant.
 * Returns the two S3 keys to store on the Bodyguard row.
 */
export async function uploadBodyguardPhoto(bodyguardId, fileBuffer) {
  const blurredBuffer = await sharp(fileBuffer)
    .resize(80, 80)
    .blur(15)
    .jpeg({ quality: 70 })
    .toBuffer();

  const photoKey = `Bodyguards/Unblurred/${bodyguardId}-${uuidv4()}.jpg`;
  const blurredKey = `Bodyguards/Blurred/${bodyguardId}-${uuidv4()}.jpg`;

  await Promise.all([
    s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: photoKey,
      Body: fileBuffer,
      ContentType: "image/jpeg",
    })),
    s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: blurredKey,
      Body: blurredBuffer,
      ContentType: "image/jpeg",
    })),
  ]);

  return { photoKey, blurredKey };
}

/**
 * Object key for a folder. `slot=wide` is the second catalog image.
 *
 * @param {"unblurred"|"blurred"|"dummy"|"assets"|"icons"|"photos"} folder
 * @param {string} ownerId
 * @param {"image"|"wide"} [slot]
 * @returns {string|null}
 */
export function bodyguardPhotoObjectKey(folder, ownerId, slot = "image") {
  if (folder === "unblurred") return `Bodyguards/Unblurred/ProfilePic/${ownerId}.jpg`;
  if (folder === "dummy") return `dummy/${ownerId}.jpg`;
  if (folder === "blurred") return `Bodyguards/Blurred/${ownerId}.jpg`;
  if (folder === "photos") return `Bodyguards/Unblurred/Photos/${ownerId}/${uuidv4()}.jpg`;
  if (folder === "assets") {
    const name = slot === "wide" ? `${ownerId}-wide` : ownerId;
    return `assets/${name}.jpg`;
  }
  if (folder === "icons") return `icons/${ownerId}.jpg`;
  return null;
}

/**
 * Stores one photo in the named folder. Blurred uploads are resized and blurred.
 *
 * @param {"unblurred"|"blurred"|"dummy"|"assets"|"icons"|"photos"} folder
 * @param {string} ownerId
 * @param {Buffer} fileBuffer
 * @param {"image"|"wide"} [slot]
 * @returns {Promise<string>}
 */
/**
 * Resize and store one JPEG on the shared S3 client.
 *
 * @param {string} key
 * @param {Buffer} fileBuffer
 * @param {boolean} [blurred]
 * @returns {Promise<string>}
 */
async function storeJpeg(key, fileBuffer, blurred = false) {
  const image = sharp(fileBuffer).rotate();
  const body = blurred
    ? await image.resize(480, 480, { fit: "cover" }).blur(18).jpeg({ quality: 70 }).toBuffer()
    : await image
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();

  await s3.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: "image/jpeg",
    }),
  );

  return key;
}

export async function uploadBodyguardPhotoKind(folder, ownerId, fileBuffer, slot = "image") {
  const key = bodyguardPhotoObjectKey(folder, ownerId, slot);
  if (!key) throw new Error("photo folder must be unblurred, blurred, dummy, assets, icons, or photos");
  return storeJpeg(key, fileBuffer, folder === "blurred");
}

/**
 * Main car photo replaces `cars/{id}/photo.jpg`. Gallery photos get a new key
 * under `cars/{id}/gallery/`.
 *
 * @param {string} carId
 * @param {Buffer} fileBuffer
 * @param {"photo"|"gallery"} [slot]
 * @returns {Promise<string>}
 */
export async function uploadCarPhoto(carId, fileBuffer, slot = "photo") {
  const ownerId = String(carId || "").trim();
  if (!ownerId || ownerId.includes("/") || ownerId.includes("..")) {
    throw new Error("car id is required");
  }
  const key =
    slot === "gallery"
      ? `cars/${ownerId}/gallery/${uuidv4()}.jpg`
      : `cars/${ownerId}/photo.jpg`;
  return storeJpeg(key, fileBuffer, false);
}

/**
 * @param {string|null|undefined} key
 */
export async function deleteBodyguardPhotoObject(key) {
  if (typeof key !== "string") return;
  const objectKey = key.trim();
  if (!objectKey || /^https?:\/\//i.test(objectKey)) return;

  await s3
    .send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: objectKey }))
    .catch(() => {});
}