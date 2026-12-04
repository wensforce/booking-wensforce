import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { postMultipart } from "../api/axios";
import { getAccessToken, setTokens } from "../utils/storage";
import { buildProfilePhotoFormData } from "./pickProfileImage";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

/**
 * @typedef {import("./pickProfileImage.js").PickedProfileImage} PickedProfileImage
 */

/**
 * @param {string} uri
 * @param {string} fileName
 * @returns {Promise<string>}
 */
async function resolveNativeUploadUri(uri, fileName) {
  if (Platform.OS !== "android" || !uri.startsWith("content://")) {
    return uri;
  }

  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) return uri;

  const safeName = fileName.replace(/[^\w.-]/g, "_");
  const dest = `${cacheDir}profile-upload-${Date.now()}-${safeName}`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}

/**
 * Upload profile photo using Expo FileSystem on native (reliable multipart) or fetch on web.
 *
 * @param {PickedProfileImage} picked
 * @returns {Promise<{ success?: boolean; message?: string; profile?: object }>}
 */
export async function uploadClientProfilePhotoRequest(picked) {
  if (!API_BASE_URL) {
    throw new Error("EXPO_PUBLIC_API_BASE_URL is not configured.");
  }

  if (Platform.OS === "web") {
    const formData = await buildProfilePhotoFormData(picked);
    return /** @type {Promise<{ success?: boolean; message?: string; profile?: object }>} */ (
      postMultipart("/client/profile/photo", formData, { timeout: 60000 })
    );
  }

  const token = await getAccessToken();
  const uploadUri = await resolveNativeUploadUri(picked.uri, picked.fileName);

  const result = await FileSystem.uploadAsync(
    `${API_BASE_URL}/client/profile/photo`,
    uploadUri,
    {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: "photo",
      mimeType: picked.mimeType || "image/jpeg",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  );

  const rotatedHeader =
    result.headers?.["x-new-access-token"] ??
    result.headers?.["X-New-Access-Token"];
  if (typeof rotatedHeader === "string" && rotatedHeader.trim()) {
    await setTokens(rotatedHeader.trim());
  }

  /** @type {{ success?: boolean; message?: string; profile?: object }} */
  let data;
  try {
    data = JSON.parse(result.body);
  } catch {
    throw new Error("Invalid server response while uploading photo.");
  }

  if (result.status < 200 || result.status >= 300) {
    const message =
      typeof data.message === "string" && data.message.trim()
        ? data.message.trim()
        : "Could not upload profile photo.";
    const error = new Error(message);
    error.response = { status: result.status, data };
    throw error;
  }

  return data;
}
