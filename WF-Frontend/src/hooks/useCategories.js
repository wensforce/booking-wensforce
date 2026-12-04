import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
    selectCatalogError,
    selectCatalogStatus,
    selectChildren,
    selectProducts,
} from "../app/store/slices/catalog.slice";

/**
 * Categories for a product, read from the catalog already in Redux.
 *
 * @param {string | null | undefined} productId - from route params when present
 * @param {string | null | undefined} [productSlug] - used to look up id when params are missing
 */
export function useCategories(productId, productSlug) {
    const products = useSelector(selectProducts);
    const status = useSelector(selectCatalogStatus);
    const catalogError = useSelector(selectCatalogError);

    const resolvedProductId = useMemo(() => {
        if (typeof productId === "string" && productId.trim()) {
            return productId.trim();
        }

        if (!productSlug) {
            return null;
        }

        const product = products.find(
            (row) => row.slug === productSlug && row.is_active !== false,
        );

        return product?.id ?? null;
    }, [productId, productSlug, products]);

    const categories = useSelector((state) => selectChildren(state, resolvedProductId));
    const isLoading = status === "idle" || status === "loading";

    const error = useMemo(() => {
        if (status === "failed") {
            return new Error(catalogError || "Could not load categories.");
        }

        if (status === "succeeded" && !resolvedProductId) {
            return new Error(
                productSlug
                    ? `Product "${productSlug}" was not found`
                    : "Product id is required",
            );
        }

        return null;
    }, [status, catalogError, resolvedProductId, productSlug]);

    return { categories, isLoading, error };
}
