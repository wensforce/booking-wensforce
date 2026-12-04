import { Platform } from "react-native";

/** Current runtime platform: `"ios"` | `"android"` | `"web"`. */
export const OS = Platform.OS;

export const isWeb = Platform.OS === "web";
export const isNative = Platform.OS !== "web";
export const isIOS = Platform.OS === "ios";
export const isAndroid = Platform.OS === "android";

/**
 * Frontend platform gate — pick a value by `Platform.OS`.
 * iOS and Android share `native` unless a more specific key is provided.
 *
 * @template T
 * @param {{ web?: T; native?: T; ios?: T; android?: T; default?: T }} map
 * @returns {T | undefined}
 */
export function platformSwitch(map) {
  if (Platform.OS === "web" && map.web != null) return map.web;
  if (Platform.OS === "ios" && map.ios != null) return map.ios;
  if (Platform.OS === "android" && map.android != null) return map.android;
  if (isNative && map.native != null) return map.native;
  return map.default;
}

/**
 * Pick a route href for the current platform.
 *
 * @param {{ web?: string; native?: string; default?: string }} map
 * @returns {string | undefined}
 */
export function platformHref(map) {
  return platformSwitch(map);
}
