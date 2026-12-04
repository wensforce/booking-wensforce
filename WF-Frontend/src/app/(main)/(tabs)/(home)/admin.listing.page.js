import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import AdminListingPage from "../../../../components/admin/AdminListingPage";
import { adminEntityTypeFromProductSlug } from "../../../../lib/productEntityType";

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
 * Admin directory for whichever product was opened from home.
 *
 * @returns {import("react").ReactElement}
 */
export default function AdminListingRoute() {
  const params = useLocalSearchParams();
  const product = useMemo(
    () => ({
      slug: readParam(params.productSlug),
      id: readParam(params.productId),
      name: readParam(params.productName),
    }),
    [params.productId, params.productName, params.productSlug],
  );
  const catalog = readParam(params.catalog) === "dummy" ? "dummy" : "real";
  const entityType = adminEntityTypeFromProductSlug(product.slug);

  return (
    <AdminListingPage
      product={product}
      catalog={catalog}
      entity_type={entityType}
    />
  );
}
