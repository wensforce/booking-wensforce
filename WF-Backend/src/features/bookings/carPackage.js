/** Package keys stored on `Car.pricing` / `Car.cost_pricing`, e.g. "8hr_80km". */
const PACKAGE_KEY = /^(\d+)hr_(\d+)km$/;

/**
 * Hours and kilometres come from the key. The rupee value is the client price
 * on `pricing` (same keys as `cost_pricing`, already marked up).
 *
 * @param {unknown} pricing
 * @returns {{ key: string, hours: number, km: number, price: number }[]}
 */
export function decodeCarPackages(pricing) {
  if (!pricing || typeof pricing !== "object" || Array.isArray(pricing)) {
    return [];
  }

  /** @type {{ key: string, hours: number, km: number, price: number }[]} */
  const packages = [];

  for (const [key, value] of Object.entries(pricing)) {
    const match = PACKAGE_KEY.exec(key);
    const price = typeof value === "number" ? value : Number(value);
    if (!match || !Number.isInteger(price) || price <= 0) continue;
    packages.push({
      key,
      hours: Number(match[1]),
      km: Number(match[2]),
      price,
    });
  }

  packages.sort((a, b) => a.hours - b.hours || a.km - b.km);
  return packages;
}
