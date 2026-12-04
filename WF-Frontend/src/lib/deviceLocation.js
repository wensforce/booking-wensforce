import * as Location from "expo-location";
import { Platform } from "react-native";
import {
  reverseGeocodeCoordinates as reverseGeocodeViaApi,
  saveLocation,
} from "../api/auth.api";

/**
 * @typedef {object} DeviceAddress
 * @property {string} country
 * @property {string} state
 * @property {string} city
 * @property {string} pincode
 */

/**
 * @param {string | null | undefined} value
 * @returns {string}
 */
function normalizePincode(value) {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 6);
}

/**
 * @param {import("expo-location").LocationGeocodedAddress} address
 * @returns {DeviceAddress}
 */
function parseNativeAddress(address) {
  return {
    country: address.country?.trim() ?? "",
    state: (address.region ?? address.subregion ?? "").trim(),
    city: (address.city ?? address.district ?? address.subregion ?? "").trim(),
    pincode: normalizePincode(address.postalCode),
  };
}

/**
 * @param {Record<string, unknown>} address
 * @returns {DeviceAddress}
 */
function parseNominatimAddress(address) {
  const cityCandidates = [
    address.city,
    address.town,
    address.village,
    address.municipality,
    address.suburb,
    address.city_district,
    address.county,
    address.state_district,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);

  return {
    country: String(address.country ?? "").trim(),
    state: String(address.state ?? address.region ?? "").trim(),
    city: cityCandidates[0] ?? "",
    pincode: normalizePincode(address.postcode),
  };
}

/**
 * @param {DeviceAddress} address
 * @returns {DeviceAddress}
 */
function assertAddress(address) {
  if (!address.country && !address.state && !address.city) {
    throw new Error("Location lookup did not return enough address details.");
  }

  return address;
}

const LOCATION_TIMEOUT_MS = 15000;

/**
 * @param {Promise<DeviceAddress>} promise
 * @param {number} ms
 * @returns {Promise<DeviceAddress>}
 */
function withTimeout(promise, ms) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error("Location request timed out."));
    }, ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/**
 * Asks for location access when it has not been granted, then reads GPS.
 * Browsers without the Permissions API still prompt via getCurrentPosition.
 *
 * @returns {Promise<void>}
 */
async function ensureLocationPermission() {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === "granted") return;
  } catch {
    // Permissions API missing — the position read below still prompts.
    return;
  }

  throw new Error("Location permission is required to detect your area.");
}

/**
 * Requests location permission, reads GPS coordinates, and reverse-geocodes
 * them into country, state, city, and pincode when available.
 *
 * Native: expo-location reverse geocoding.
 * Web: backend Nominatim proxy (browser fetch cannot send a valid User-Agent).
 *
 * @returns {Promise<DeviceAddress>}
 */
export async function fetchDeviceAddress() {
  await ensureLocationPermission();

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  const { latitude, longitude } = position.coords;

  if (Platform.OS === "web") {
    const data = await reverseGeocodeViaApi({ lat: latitude, lon: longitude });
    const address = data?.address ?? {};
    return assertAddress(parseNominatimAddress(address));
  }

  const results = await Location.reverseGeocodeAsync({
    latitude,
    longitude,
  });

  const address = results[0];

  if (!address) {
    throw new Error("Could not determine your location from GPS coordinates.");
  }

  return assertAddress(parseNativeAddress(address));
}

/** @type {Promise<DeviceAddress> | null} */
let pendingAddress = null;

/**
 * Starts the permission prompt and GPS read in the verify click, before the
 * OTP request, so the browser still treats it as a user action.
 *
 * @returns {Promise<DeviceAddress>}
 */
export function beginLocationCapture() {
  if (pendingAddress) return pendingAddress;

  if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(() => {}, () => {});
  }

  const run = fetchDeviceAddress();
  run.catch(() => {});
  pendingAddress = run;
  void run.finally(() => {
    if (pendingAddress === run) pendingAddress = null;
  });
  return run;
}

/**
 * After a successful OTP check, store the location captured for this verify.
 * A denied or incomplete lookup does not fail sign-in.
 *
 * @param {Promise<DeviceAddress>} [locationPromise]
 * @returns {Promise<{ saved: boolean, permissionDenied: boolean }>}
 */
export async function captureVerifiedLocation(locationPromise) {
  const pending = locationPromise ?? beginLocationCapture();

  try {
    const address = await withTimeout(pending, LOCATION_TIMEOUT_MS);
    if (
      !address.city ||
      !address.state ||
      !address.country ||
      !/^\d{6}$/.test(address.pincode)
    ) {
      return { saved: false, permissionDenied: false };
    }

    await saveLocation(address);
    return { saved: true, permissionDenied: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      saved: false,
      permissionDenied: /permission/i.test(message),
    };
  }
}
