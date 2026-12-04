import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Laptop / desktop floor (Tailwind `xl`). Phones, iPads, and tablets stay on
 * mobile UI below this; the current wide home + inline nav only from here up.
 */
export const WIDE_APP_LAYOUT_MIN_WIDTH = 1280;

/** Centered content column as a fraction of the viewport on wide layouts. */
export const WIDE_CONTENT_WIDTH_RATIO = 0.75;

/** Percentage width string for wide home / header columns. */
export const WIDE_CONTENT_WIDTH_PERCENT = `${WIDE_CONTENT_WIDTH_RATIO * 100}%`;

/**
 * Reliable centered 70% column (avoids NativeWind `w-full` overriding `w-[70%]`).
 *
 * @returns {import("react-native").ViewStyle}
 */
export function wideContentColumnStyle() {
  return {
    width: WIDE_CONTENT_WIDTH_PERCENT,
    maxWidth: WIDE_CONTENT_WIDTH_PERCENT,
    alignSelf: "center",
  };
}

/** Max content width (`max-w-6xl`) for wide app screens. */
export const WIDE_MAX_CONTENT_WIDTH = 1152;

/**
 * True on laptop / desktop widths. Phones, iPads, and tablets return false.
 *
 * @returns {boolean}
 */
export function useIsWideAppLayout() {
  const { width } = useWindowDimensions();
  return width >= WIDE_APP_LAYOUT_MIN_WIDTH;
}

/** Compact bottom tab bar body, excluding the home-indicator inset. */
export const COMPACT_TAB_BAR_BODY_HEIGHT = 68;

/**
 * Height the compact tab bar occupies. Zero on the wide layout, where there is no tab bar.
 * The bar is overlaid, so screens clear it with padding instead of shrinking the page.
 *
 * @returns {number}
 */
export function useCompactTabBarHeight() {
  const insets = useSafeAreaInsets();
  const isWideLayout = useIsWideAppLayout();
  if (isWideLayout) return 0;
  return COMPACT_TAB_BAR_BODY_HEIGHT + Math.max(insets.bottom, 8);
}
