import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import AdminProductIdentifierPage from "../../../../components/admin/AdminProductIdentifierPage";
import { useProducts } from "../../../../hooks/useProducts";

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
 * Admin-only product page: manage categories and the dummy and real catalogs.
 *
 * @returns {import("react").ReactElement}
 */
export default function AdminProductIdentifierRoute() {
  const params = useLocalSearchParams();
  const { products } = useProducts();
  const productId = readParam(params.productId);
  const productSlug = readParam(params.productSlug);

  const catalogProduct = useMemo(
    () =>
      products.find((row) => productId && row.id === productId) ||
      products.find((row) => productSlug && row.slug === productSlug) ||
      null,
    [productId, productSlug, products],
  );

  const product = useMemo(
    () => ({
      slug: productSlug || catalogProduct?.slug || "",
      id: productId || catalogProduct?.id || "",
      name: readParam(params.productName) || catalogProduct?.name || "",
    }),
    [catalogProduct, params.productName, productId, productSlug],
  );

  return <AdminProductIdentifierPage product={product} />;
}
