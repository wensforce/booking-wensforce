const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** @type {readonly string[]} */
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * @param {unknown} value
 * @returns {Date}
 */
export function parseCreditHistoryDate(value) {
  if (value instanceof Date) return value;
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value);
  if (value && typeof value === "object") {
    const iso =
      /** @type {{ toISOString?: () => string }} */ (value).toISOString?.() ??
      /** @type {{ created_at?: string; createdAt?: string }} */ (value).created_at ??
      /** @type {{ createdAt?: string }} */ (value).createdAt;
    if (typeof iso === "string") return parseCreditHistoryDate(iso);
  }
  if (typeof value !== "string") return new Date(Number.NaN);

  const trimmed = value.trim();
  if (!trimmed) return new Date(Number.NaN);

  const hasExplicitZone =
    trimmed.endsWith("Z") ||
    /[+-]\d{2}:\d{2}$/.test(trimmed) ||
    /[+-]\d{4}$/.test(trimmed);

  if (!hasExplicitZone && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(trimmed)) {
    return new Date(trimmed.replace(" ", "T") + "Z");
  }

  return new Date(trimmed);
}

/**
 * Formats a UTC instant for display in IST without relying on IANA `timeZone`
 * (some React Native/Hermes builds omit timezone data).
 *
 * @param {unknown} value
 * @returns {{ date: string; time: string; combined: string }}
 */
export function formatCreditHistoryDate(value) {
  const date = parseCreditHistoryDate(value);
  if (Number.isNaN(date.getTime())) {
    return { date: "—", time: "", combined: "—" };
  }

  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const day = ist.getUTCDate();
  const month = MONTHS_SHORT[ist.getUTCMonth()] ?? "";
  const year = ist.getUTCFullYear();
  const hours24 = ist.getUTCHours();
  const minutes = ist.getUTCMinutes();

  const dateLabel = `${day} ${month} ${year}`;

  const minuteLabel = String(minutes).padStart(2, "0");
  const hours12 = hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? "PM" : "AM";
  const timeLabel = `${hours12}:${minuteLabel} ${ampm}`;

  const combined = `${dateLabel} · ${timeLabel} IST`;

  return { date: dateLabel, time: timeLabel, combined };
}
