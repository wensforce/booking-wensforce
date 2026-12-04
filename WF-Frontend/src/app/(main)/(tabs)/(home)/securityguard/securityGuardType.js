import { useMemo } from "react";
import ServiceTypePage from "../../../../../components/services/ServiceTypePage";
import { useCategories } from "../../../../../hooks/useCategories";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import { serviceTiersFromCategories } from "../../../../../lib/serviceTiersFromCategories";

/**
 * Security guard service tier selection screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function SecurityGuardTypeScreen() {
  const productId = useProductIdParam();
  const { categories, isLoading, error } = useCategories(
    productId,
    "security-guard",
  );

  const tiers = useMemo(
    () => serviceTiersFromCategories(categories),
    [categories],
  );

  return (
    <ServiceTypePage
      title="Choose Your"
      titleAccent="Coverage"
      subtitle="Vetted guards for premises, events, and residential security."
      tiers={tiers}
      isLoading={isLoading}
      errorMessage={
        error instanceof Error
          ? error.message
          : error
            ? "Could not load security guard options."
            : undefined
      }
    />
  );
}
