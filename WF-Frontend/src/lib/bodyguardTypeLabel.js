/** Display names only. API values stay `in_house`, `paid`, and `free`. */
export const BODYGUARD_TYPE_LABELS = {
  in_house: "Service guarantee",
  paid: "Service warranty",
  free: "As is",
};

/**
 * @param {unknown} type
 * @returns {string}
 */
export function bodyguardTypeLabel(type) {
  const key = String(type ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return BODYGUARD_TYPE_LABELS[key] ?? "";
}
