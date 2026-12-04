import { useLocalSearchParams } from "expo-router";

/**
 * Reads `productId` passed from home when opening a product type screen.
 *
 * @returns {string | undefined}
 */
export function useProductIdParam() {
  const params = useLocalSearchParams();
  const raw = params.productId;

  if (typeof raw === "string" && raw.trim()) {
    return raw.trim();
  }

  if (Array.isArray(raw) && typeof raw[0] === "string" && raw[0].trim()) {
    return raw[0].trim();
  }

  return undefined;
}
