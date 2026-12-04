/** Catalog product slugs that map to Prisma `EntityType` unlock lists. */
const PRODUCT_SLUG_TO_ENTITY_TYPE = {
  bodyguard: "bodyguard",
  "security-guard": "security_guard",
  security_guard: "security_guard",
};

/**
 * Product slugs that have an admin directory table.
 * `car` is not an unlock type, so it stays off the map above.
 */
const PRODUCT_SLUG_TO_ADMIN_ENTITY_TYPE = {
  bodyguard: "bodyguard",
  "car-booking": "car",
  car: "car",
  "security-guard": "security_guard",
  security_guard: "security_guard",
};

/**
 * @param {string|null|undefined} slug
 * @returns {string|null}
 */
export function entityTypeFromProductSlug(slug) {
  if (typeof slug !== "string" || !slug.trim()) return null;

  const raw = slug.trim().toLowerCase();
  if (PRODUCT_SLUG_TO_ENTITY_TYPE[raw]) {
    return PRODUCT_SLUG_TO_ENTITY_TYPE[raw];
  }

  const normalized = raw.replace(/-/g, "_");
  return PRODUCT_SLUG_TO_ENTITY_TYPE[normalized] ?? null;
}

/**
 * @param {{ slug?: string; id?: string }|null|undefined} product
 * @returns {string|null}
 */
export function entityTypeFromProduct(product) {
  return entityTypeFromProductSlug(product?.slug ?? product?.id);
}

/**
 * Prisma table key for the admin directory.
 * bodyguard → bodyguards, car-booking → cars, security-guard → security_guards.
 *
 * @param {string|null|undefined} slug
 * @returns {"bodyguard"|"security_guard"|"car"|null}
 */
export function adminEntityTypeFromProductSlug(slug) {
  if (typeof slug !== "string" || !slug.trim()) return null;

  const raw = slug.trim().toLowerCase();
  if (PRODUCT_SLUG_TO_ADMIN_ENTITY_TYPE[raw]) {
    return PRODUCT_SLUG_TO_ADMIN_ENTITY_TYPE[raw];
  }

  const normalized = raw.replace(/-/g, "_");
  return PRODUCT_SLUG_TO_ADMIN_ENTITY_TYPE[normalized] ?? null;
}

/**
 * @param {unknown} locations
 * @param {Record<string, unknown>|null|undefined} [profile]
 * @returns {string}
 */
export function formatUnlockedProfileLocation(locations, profile) {
  if (Array.isArray(locations) && locations.length > 0) {
    const first = locations[0];
    if (typeof first === "string" && first.trim()) return first.trim();
    if (first && typeof first === "object") {
      const row = /** @type {Record<string, unknown>} */ (first);
      const parts = [row.city, row.state]
        .map((part) => (typeof part === "string" ? part.trim() : ""))
        .filter(Boolean);
      if (parts.length > 0) return parts.join(", ");
    }
  }

  const city =
    typeof profile?.preferred_city === "string"
      ? profile.preferred_city.trim()
      : "";
  const state =
    typeof profile?.preferred_state === "string"
      ? profile.preferred_state.trim()
      : "";
  const parts = [city, state].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Location unavailable";
}


