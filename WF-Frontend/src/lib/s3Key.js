/**
 * @param {string | null | undefined} value
 * @returns {string | undefined}
 */
export function s3Key(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}
