import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const DEVICE_ID_KEY = "@wensforce/device_id";

/**
 * @returns {"android"|"ios"|"web"}
 */
export function getDeviceType() {
  if (Platform.OS === "ios") return "ios";
  if (Platform.OS === "android") return "android";
  return "web";
}

/**
 * @returns {string}
 */
function createDeviceId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

/**
 * @returns {Promise<string>}
 */
async function getOrCreateDeviceId() {
  const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;

  const deviceId = createDeviceId();
  await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  return deviceId;
}

/**
 * @returns {string}
 */
function getDeviceLabel() {
  if (Platform.OS === "web") {
    return (typeof navigator !== "undefined" ? navigator.userAgent : "web browser").slice(
      0,
      100,
    );
  }

  return `${Platform.OS} ${String(Platform.Version ?? "")}`.trim().slice(0, 100);
}

/**
 * Device metadata required by auth API validation.
 *
 * @returns {Promise<{ device_type: "android"|"ios"|"web"; device_id: string; device_label: string }>}
 */
export async function getDeviceInfo() {
  return {
    device_type: getDeviceType(),
    device_id: await getOrCreateDeviceId(),
    device_label: getDeviceLabel(),
  };
}
