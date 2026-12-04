/**
 * Nested home flows (categories, listings, profiles, etc.) use compact insets.
 *
 * @param {readonly string[]} segments From `useSegments()`.
 * @returns {boolean}
 */
/**
 * @param {readonly string[]} segments
 * @returns {string}
 */
export function homeFlowLeafSegment(segments) {
  if (!segments.includes("(home)")) {
    return "home";
  }

  return segments[segments.length - 1] ?? "home";
}

export function shouldHideMainTabBar(segments) {
  const leaf = segments[segments.length - 1];
  if (
    segments.includes("(profile)") &&
    (leaf === "unlocked.profile" || leaf === "bodyguard.profile")
  ) {
    return true;
  }

  if (!segments.includes("(home)")) {
    return false;
  }

  return homeFlowLeafSegment(segments) !== "home";
}

/**
 * Nested screen insets for listing / profile flows — not tier pickers shown as
 * transparent modals over home (those keep the home shell width underneath).
 *
 * @param {readonly string[]} segments
 * @returns {boolean}
 */
export function shouldUseNestedHomeScreenInsets(segments) {
  if (!shouldHideMainTabBar(segments)) {
    return false;
  }

  return !isCompactPopupRoute(homeFlowLeafSegment(segments));
}

/** Uniform edge inset on nested home screens (smaller than home `px-6`). */
export const NESTED_HOME_EDGE_PADDING = 12;

const HOME_SERVICE_TYPE_SCREEN_NAMES = new Set([
  "bodyguardType",
  "carType",
  "securityGuardType",
  "gourmetChefType",
]);

/**
 * Tier-picker routes opened from the home service grid (bodyguard, car, etc.).
 *
 * @param {string|undefined} routeName Expo Router stack route name.
 * @returns {boolean}
 */
export function isHomeServiceTypeScreen(routeName) {
  if (typeof routeName !== "string" || !routeName) {
    return false;
  }

  return HOME_SERVICE_TYPE_SCREEN_NAMES.has(routeLeaf(routeName));
}

/**
 * Listing routes opened from a service-type / sub-category selection.
 *
 * @param {string|undefined} routeName Expo Router stack route name.
 * @returns {boolean}
 */
export function isHomeListingScreen(routeName) {
  if (typeof routeName !== "string" || !routeName) {
    return false;
  }

  return routeLeaf(routeName).endsWith(".listing");
}

/**
 * Unlocked profile opened from a listing card.
 *
 * @param {string|undefined} routeName
 * @returns {boolean}
 */
export function isHomeUnlockedProfileScreen(routeName) {
  const leaf = routeLeaf(routeName);
  return (
    leaf === "unlocked.profile" ||
    leaf === "bodyguard.profile" ||
    leaf === "admin-bodyguard" ||
    leaf === "car.view"
  );
}

/**
 * Compact routes that scale in from the center (service type, listing, unlocked profile).
 *
 * @param {string|undefined} routeName
 * @returns {boolean}
 */
export function isCompactPopupRoute(routeName) {
  return (
    isHomeServiceTypeScreen(routeName) ||
    isHomeListingScreen(routeName) ||
    isHomeUnlockedProfileScreen(routeName)
  );
}

/**
 * @param {string|undefined} routeName
 * @returns {string}
 */
function routeLeaf(routeName) {
  if (typeof routeName !== "string" || !routeName) {
    return "";
  }

  return routeName.includes("/")
    ? routeName.split("/").pop() ?? ""
    : routeName;
}

/**
 * Stack options for home → service-type popup on phone / tablet.
 *
 * @returns {import("@react-navigation/native-stack").NativeStackNavigationOptions}
 */
export function homeServiceTypePopupStackOptions() {
  return {
    animation: "none",
    presentation: "card",
    animationDuration: 0,
    contentStyle: { flex: 1, backgroundColor: "#FFFFFF" },
  };
}

/**
 * Screen wrapper padding for nested home flows — left, right, top, and bottom.
 *
 * @param {import("react-native-safe-area-context").EdgeInsets} insets
 * @returns {import("react-native").ViewStyle}
 */
export function nestedHomeScreenInsetStyle(insets) {
  return {
    paddingLeft: NESTED_HOME_EDGE_PADDING,
    paddingRight: NESTED_HOME_EDGE_PADDING,
    paddingTop: NESTED_HOME_EDGE_PADDING,
    paddingBottom: Math.max(insets?.bottom ?? 0, NESTED_HOME_EDGE_PADDING),
  };
}

/**
 * Scroll `contentContainer` bottom padding when a screen has a fixed footer and
 * no bottom tab bar (nested home flows).
 *
 * @param {number} [footerBodyHeight=64] Footer content height excluding safe area.
 * @returns {number}
 */
export function nestedHomeStickyFooterScrollPadding(footerBodyHeight = 64) {
  return footerBodyHeight + 8;
}

/**
 * Modest end padding for nested home scroll views without a sticky footer.
 *
 * @returns {number}
 */
export function nestedHomeScrollEndPadding() {
  return 8;
}

/** @deprecated Use shouldHideMainTabBar */
export const shouldHideMainTabChrome = shouldHideMainTabBar;
