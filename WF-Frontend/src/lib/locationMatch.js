/** @type {string[][]} */
const LOCATION_ALIAS_GROUPS = [
  ["bengaluru", "bangalore"],
  ["gurugram", "gurgaon"],
  ["delhi", "new delhi", "national capital territory of delhi"],
];

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeLocationToken(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * @param {string} left
 * @param {string} right
 * @returns {boolean}
 */
function locationTokensMatch(left, right) {
  const a = normalizeLocationToken(left);
  const b = normalizeLocationToken(right);

  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  for (const group of LOCATION_ALIAS_GROUPS) {
    if (group.includes(a) && group.includes(b)) {
      return true;
    }
  }

  return false;
}

/**
 * Picks the best dropdown option for a reverse-geocoded label.
 *
 * @param {string[]} options
 * @param {string} value
 * @returns {string}
 */
export function findBestLocationMatch(options, value) {
  if (!value || options.length === 0) return "";

  const exact = options.find((option) => locationTokensMatch(option, value));
  if (exact) return exact;

  const partialMatches = options.filter((option) => {
    const normalized = normalizeLocationToken(value);
    const candidate = normalizeLocationToken(option);
    return (
      normalized.includes(candidate) ||
      candidate.includes(normalized) ||
      locationTokensMatch(option, value)
    );
  });

  if (partialMatches.length === 1) {
    return partialMatches[0];
  }

  if (partialMatches.length > 1) {
    return partialMatches.sort((a, b) => b.length - a.length)[0];
  }

  return "";
}
