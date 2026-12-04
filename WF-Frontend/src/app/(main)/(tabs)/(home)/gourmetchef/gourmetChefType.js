import { useMemo } from "react";
import ServiceTypePage from "../../../../../components/services/ServiceTypePage";
import { useCategories } from "../../../../../hooks/useCategories";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import { serviceTiersFromCategories } from "../../../../../lib/serviceTiersFromCategories";

/**
 * Gourmet chef service tier selection screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function GourmetChefTypeScreen() {
  const productId = useProductIdParam();
  const { categories, isLoading, error } = useCategories(
    productId,
    "gourmet-chef",
  );

  const tiers = useMemo(
    () => serviceTiersFromCategories(categories),
    [categories],
  );

  return (
    <ServiceTypePage
      title="Choose Your"
      titleAccent="Chef"
      subtitle="Expert chefs for private dining and special occasions."
      tiers={tiers}
      isLoading={isLoading}
      errorMessage={
        error instanceof Error
          ? error.message
          : error
            ? "Could not load gourmet chef options."
            : undefined
      }
    />
  );
}
