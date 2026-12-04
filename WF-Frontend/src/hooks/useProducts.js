import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
    selectCatalogError,
    selectCatalogStatus,
    selectProducts,
} from "../app/store/slices/catalog.slice";

export const useProducts = () => {
    const products = useSelector(selectProducts);
    const status = useSelector(selectCatalogStatus);
    const catalogError = useSelector(selectCatalogError);

    const error = useMemo(
        () => (status === "failed" ? new Error(catalogError || "Could not load services.") : null),
        [status, catalogError],
    );

    return {
        products,
        isLoading: status === "idle" || status === "loading",
        error,
    };
};
