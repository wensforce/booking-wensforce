import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import AdminListingPage from "../../../../../components/admin/AdminListingPage";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].trim();
  return "";
}

/**
 * Bodyguard entry into the shared admin directory.
 *
 * @returns {import("react").ReactElement}
 */
export default function AdminBodyguardsScreen() {
  const params = useLocalSearchParams();
  const productId = readParam(params.productId);
  const product = useMemo(
    () => ({
      slug: "bodyguard",
      name: "Bodyguard",
      ...(productId ? { id: productId } : {}),
    }),
    [productId],
  );

  return <AdminListingPage product={product} entity_type="bodyguard" />;
}
