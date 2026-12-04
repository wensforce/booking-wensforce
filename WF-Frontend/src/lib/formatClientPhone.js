/**
 * @param {{ phone?: string; country_code?: string|null }|null|undefined} client
 * @returns {string}
 */
export function formatClientPhoneForWatermark(client) {
  if (!client?.phone?.trim()) return "";

  const phone = client.phone.trim();
  const code = client.country_code?.trim() ?? "";

  if (!code) return phone;
  if (phone.startsWith("+")) return phone;

  const normalizedCode = code.startsWith("+") ? code : `+${code}`;
  return `${normalizedCode} ${phone}`;
}
