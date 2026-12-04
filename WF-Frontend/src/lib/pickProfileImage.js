import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

/**
 * @typedef {object} PickedProfileImage
 * @property {string} uri
 * @property {string} mimeType
 * @property {string} fileName
 */

/**
 * @param {"camera"|"library"} source
 * @param {[number, number]} [aspect]
 * @param {{ allowsEditing?: boolean }} [options]
 * @returns {Promise<PickedProfileImage|null>}
 */
export async function pickProfileImage(source, aspect = [1, 1], options = {}) {
  const allowsEditing = options.allowsEditing !== false;
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error("Camera permission is required to take a profile photo.");
    }
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error("Photo library permission is required to choose a photo.");
    }
  }

  const pickerOptions = {
    mediaTypes: ["images"],
    allowsEditing,
    quality: 0.85,
    ...(allowsEditing ? { aspect } : {}),
  };

  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const uri = asset.uri;
  if (!uri) return null;

  const mimeType = asset.mimeType ?? "image/jpeg";
  const ext = mimeType.includes("png")
    ? "png"
    : mimeType.includes("webp")
      ? "webp"
      : "jpg";
  const fileName =
    asset.fileName?.trim() || `profile-${Date.now()}.${ext}`;

  return {
    uri,
    mimeType,
    fileName: fileName.includes(".") ? fileName : `${fileName}.${ext}`,
  };
}

/**
 * @param {PickedProfileImage} picked
 * @returns {Promise<FormData>}
 */
export async function buildProfilePhotoFormData(picked) {
  const formData = new FormData();

  if (Platform.OS === "web") {
    const response = await fetch(picked.uri);
    const blob = await response.blob();
    formData.append("photo", blob, picked.fileName);
    return formData;
  }

  let uri = picked.uri;
  if (
    Platform.OS === "android" &&
    !uri.startsWith("file://") &&
    !uri.startsWith("content://")
  ) {
    uri = `file://${uri}`;
  }

  formData.append("photo", {
    uri,
    name: picked.fileName,
    type: picked.mimeType,
  });

  return formData;
}
