import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
    selectCatalogError,
    selectCatalogStatus,
    selectChildren,
} from "../app/store/slices/catalog.slice";

/**
 * Sub-categories for a product category, read from the catalog already in Redux.
 *
 * @param {string | null | undefined} categoryId - `ProductCategory.id` of type `category`
 */
export function useSubCategory(categoryId) {
    const subCategories = useSelector((state) => selectChildren(state, categoryId ?? null));
    const status = useSelector(selectCatalogStatus);
    const catalogError = useSelector(selectCatalogError);
    const error = useMemo(
        () => (status === "failed" ? new Error(catalogError || "Could not load options.") : null),
        [status, catalogError],
    );

    if (!categoryId) {
        return {
            subCategories: [],
            isLoading: false,
            error: null,
            hasLoaded: false,
        };
    }

    return {
        subCategories,
        isLoading: status === "idle" || status === "loading",
        error,
        hasLoaded: status === "succeeded",
    };
}
