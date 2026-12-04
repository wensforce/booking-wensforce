import { Platform } from "react-native";
import {
  WIDE_APP_LAYOUT_MIN_WIDTH,
  WIDE_CONTENT_WIDTH_RATIO,
} from "./useIsWideAppLayout";

/** Maximum content column width on web (matches ScreenContainer). */
export const WEB_MAX_CONTENT_WIDTH = 480;

/** Compact home (phone / iPad) content column — not the 480px phone shell. */
export const COMPACT_HOME_MAX_WIDTH = 840;

/** Horizontal padding used by compact home ScreenContainer (`px-4`). */
export const COMPACT_HOME_HORIZONTAL_PADDING = 32;

/** Default horizontal padding subtracted when computing responsive sizes. */
export const DEFAULT_HORIZONTAL_PADDING = 48;

/**
 * Computes a clamped pixel size based on viewport dimensions.
 *
 * Uses the smaller of width-based and height-based calculations, then clamps
 * the result between `minSize` and `maxSize`. On web, width is capped at
 * `maxContentWidth` so logos scale within the mobile-like column.
 *
 * @param {object} options
 * @param {number} options.width - Current window width.
 * @param {number} options.height - Current window height.
 * @param {number} [options.minSize=88] - Minimum returned size in px.
 * @param {number} [options.maxSize=168] - Maximum returned size in px.
 * @param {number} [options.widthRatio=0.42] - Fraction of content width.
 * @param {number} [options.heightRatio=0.12] - Fraction of screen height.
 * @param {number} [options.horizontalPadding=48] - Padding subtracted from width.
 * @param {number} [options.maxContentWidth=480] - Web content width cap.
 * @returns {number} Rounded size in pixels.
 */
export function getResponsiveSize({
  width,
  height,
  minSize = 88,
  maxSize = 168,
  widthRatio = 0.42,
  heightRatio = 0.12,
  horizontalPadding = DEFAULT_HORIZONTAL_PADDING,
  maxContentWidth = WEB_MAX_CONTENT_WIDTH,
}) {
  const contentWidth =
    Platform.OS === "web"
      ? Math.min(width, maxContentWidth) - horizontalPadding
      : width - horizontalPadding;

  const widthBased = contentWidth * widthRatio;
  const heightBased = height * heightRatio;

  return Math.round(
    Math.min(Math.max(Math.min(widthBased, heightBased), minSize), maxSize)
  );
}

/** Break below this content width → 2×2 service grid instead of one row of four. */
export const HOME_SERVICE_GRID_BREAKPOINT = 380;

/**
 * Service tile layout for the home screen grid.
 *
 * @param {number} contentWidth - Inner width after horizontal padding
 * @param {number} [gap=8] - Gap between tiles in px
 * @returns {{ columns: number; tileWidth: number; gap: number }}
 */
export function getServiceGridLayout(contentWidth, gap = 8) {
  const columns =
    contentWidth > 0 && contentWidth < HOME_SERVICE_GRID_BREAKPOINT ? 2 : 4;
  const tileWidth =
    contentWidth > 0
      ? (contentWidth - gap * (columns - 1)) / columns
      : 0;

  return { columns, tileWidth, gap };
}

/**
 * Estimates home scroll content width from the window (before onLayout).
 *
 * @param {number} windowWidth
 * @returns {number}
 */
export function getHomeContentWidthEstimate(windowWidth) {
  const isWide = windowWidth >= WIDE_APP_LAYOUT_MIN_WIDTH;

  if (isWide) {
    return Math.max(0, Math.round(windowWidth * WIDE_CONTENT_WIDTH_RATIO));
  }

  const capped = Math.min(windowWidth, COMPACT_HOME_MAX_WIDTH);
  return Math.max(0, capped - COMPACT_HOME_HORIZONTAL_PADDING);
}
