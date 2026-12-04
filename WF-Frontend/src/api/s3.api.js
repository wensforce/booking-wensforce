import api from "./axios";

/**
 * @typedef {object} ImageUrlResponse
 * @property {boolean} success
 * @property {string} message
 * @property {string} key
 * @property {string|null} url
 */

/**
 * Resolves an S3 object key from the backend to a short-lived presigned URL.
 * No auth required for most keys; unblurred bodyguard photos need a Bearer token.
 *
 * The key is sent in the JSON body. Catalog keys contain `/`, and Android's
 * fetch adapter rewrites those slashes when they are passed as `?key=`.
 *
 * @param {string} key
 * @returns {Promise<ImageUrlResponse>}
 */
export const getImageUrl = async (key) => {
  const response = await api.post("/s3/image-url", { key });
  return response.data;
};

/**
 * Bodyguard photos are stored as S3 keys. An http(s) value is not a key.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
export function bodyguardPhotoKey(value) {
  if (typeof value !== "string") return null;
  const key = value.trim();
  if (!key || /^https?:\/\//i.test(key)) return null;
  return key;
}

/**
 * @param {string|null|undefined} key
 * @returns {Promise<string|null>}
 */
export const resolveImageUrl = async (key) => {
  if (!key) return null;

  if (/^https?:\/\//i.test(key)) {
    return key;
  }

  const data = await getImageUrl(key);
  const nested =
    data?.data && typeof data.data === "object"
      ? /** @type {Record<string, unknown>} */ (data.data)
      : null;

  const url = data?.url ?? nested?.url ?? null;
  return typeof url === "string" && url.trim() ? url.trim() : null;
};

/**
 * @param {string|null|undefined} photoBlurredKey
 * @returns {Promise<string|null>}
 */
export const getBlurredBodyguardPhotoUrl = async (photoBlurredKey) => {
  const key = bodyguardPhotoKey(photoBlurredKey);
  return key ? resolveImageUrl(key) : null;
};

/**
 * @param {string|null|undefined} photoKey
 * @returns {Promise<string|null>}
 */
export const getUnblurredBodyguardPhotoUrl = async (photoKey) => {
  const key = bodyguardPhotoKey(photoKey);
  return key ? resolveImageUrl(key) : null;
};

// Backend returns { uploadUrl, key } and generates the key itself.
// "/upload/presign" is a placeholder: use your real route.
export const getUploadUrl = async ({ fileName, contentType, folder }) => {
  const { data } = await api.post("/upload/presign", { fileName, contentType, folder });
  return data;
};

export const deleteS3Object = async (key) => {
  await api.delete("/upload/delete", { data: { key } });
};




