import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const STORAGE_KEY = "wens_force_local_bookings_v1";

/**
 * @typedef {"pending"|"confirmed"} LocalBookingStatus
 */

/**
 * @typedef {object} LocalBooking
 * @property {string} id
 * @property {string} profileId
 * @property {string} profileName
 * @property {"event"|"permanent"} category
 * @property {string} packageLabel
 * @property {string} scheduleLabel
 * @property {string} locationLabel
 * @property {LocalBookingStatus} status
 * @property {string} createdAt
 * @property {string} [notes]
 * @property {number} [guardCount]
 * @property {number} [totalAmount]
 */

/**
 * @returns {Promise<LocalBooking[]>}
 */
export async function getLocalBookings() {
  if (Platform.OS === "web") return [];

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item) => item && typeof item === "object" && typeof item.id === "string",
    );
  } catch {
    return [];
  }
}

/**
 * @param {LocalBooking} booking
 * @returns {Promise<LocalBooking>}
 */
export async function addLocalBooking(booking) {
  if (Platform.OS === "web") {
    throw new Error("Local bookings are only supported on the mobile app.");
  }

  const existing = await getLocalBookings();
  const next = [booking, ...existing];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return booking;
}

/**
 * @returns {string}
 */
export function createLocalBookingId() {
  return `booking_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
