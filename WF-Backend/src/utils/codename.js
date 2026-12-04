/**
 * @param {unknown} value
 * @returns {string}
 */
function asText(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value;
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>|null}
 */
function asAddress(value) {
  if (!value) return null;
  if (typeof value === "object" && !Array.isArray(value)) {
    return /** @type {Record<string, unknown>} */ (value);
  }
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * @param {unknown} name
 * @returns {string}
 */
function initialsFromName(name) {
  const words = asText(name)
    .split(/[^A-Za-z]+/)
    .filter(Boolean);

  if (words.length === 0) return "";

  const picked =
    words.length > 3
      ? [words[0], words[1], words[words.length - 1]]
      : words.slice(0, 3);

  return picked.map((word) => word.charAt(0)).join("");
}

/**
 * @param {Record<string, unknown>|null} address
 * @returns {string}
 */
function cityPart(address) {
  const letters = asText(address?.current_city).replace(/[^A-Za-z]/g, "");
  if (!letters) return "";
  return letters.slice(0, 3);
}

/**
 * @param {Record<string, unknown>|null|undefined} bodyguard
 * @param {Record<string, unknown>|null} address
 * @returns {string}
 */
function pinPart(bodyguard, address) {
  const raw =
    address?.current_pin ?? address?.pincode ?? bodyguard?.pincode ?? "";
  const digits = asText(raw).replace(/\D/g, "");
  if (digits.length < 3) return "";
  return digits.slice(-3);
}

/**
 * @param {unknown} phone
 * @returns {string}
 */
function phonePart(phone) {
  const digits = asText(phone).replace(/\D/g, "");
  if (digits.length < 4) return "";
  return digits.slice(-4);
}

/**
 * Public alias: INITIALS-CITY-PIN-PHONE. Missing parts are left out.
 * Returns null when the name yields no initials. Never throws.
 *
 * @param {Record<string, unknown>|null|undefined} bodyguard
 * @returns {string|null}
 */
export function generateCodename(bodyguard) {
  try {
    const source = bodyguard && typeof bodyguard === "object" ? bodyguard : {};
    const initials = initialsFromName(source.name);
    if (!initials) return null;

    const address = asAddress(source.current_address);
    const parts = [
      initials,
      cityPart(address),
      pinPart(source, address),
      phonePart(source.phone),
    ].filter(Boolean);

    const codename = parts.join("-").toUpperCase();
    return codename ? codename.slice(0, 100) : null;
  } catch {
    return null;
  }
}
