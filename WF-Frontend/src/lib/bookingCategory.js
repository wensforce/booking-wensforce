/**
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeRouteParam(value) {
  if (typeof value === "string") {
    return value.trim();
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0].trim();
  }
  return "";
}

/**
 * @param {unknown} value
 * @returns {"event"|"permanent"}
 */
export function parseListingCategory(value) {
  return normalizeRouteParam(value) === "permanent" ? "permanent" : "event";
}

/**
 * Commerce category for packages and rates. Listing route param wins; otherwise
 * default to event (8 / 12 / 24 hr) — do not infer from profile.category in DB.
 *
 * @param {unknown} routeCategory
 * @returns {"event"|"permanent"}
 */
export function resolveBookingCategory(routeCategory) {
  const route = normalizeRouteParam(routeCategory);
  if (route === "permanent" || route === "event") {
    return route;
  }
  return "event";
}
