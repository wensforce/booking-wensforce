import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import ServiceTypePage from "../../../../../components/services/ServiceTypePage";
import { useCategories } from "../../../../../hooks/useCategories";
import { navigateWhenReady, prefetchRoute } from "../../../../../lib/navigateWhenReady";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import { serviceTiersFromCategories } from "../../../../../lib/serviceTiersFromCategories";

const LISTING_PATH = "/(main)/(tabs)/(home)/car/car.listing";
/** Desktop card photo. Phone cards keep their own frame. */
const CAR_WIDE_PHOTO_ASPECT = [16, 9];

/**
 * Car booking tier selection screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function CarTypeScreen() {
  const router = useRouter();
  const productId = useProductIdParam();
  const { categories, isLoading, error } = useCategories(
    productId,
    "car-booking",
  );

  const tiers = useMemo(
    () => serviceTiersFromCategories(categories),
    [categories],
  );

  const navigateToListing = useCallback(
    async (tierKey, subcategory, categoryId) => {
      const href = {
        pathname: LISTING_PATH,
        params: {
          category: tierKey,
          ...(productId ? { productId } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(subcategory ? { sub_category: subcategory } : {}),
        },
      };
      await prefetchRoute(router, href);
      navigateWhenReady(() => {
        router.push(href);
      });
    },
    [productId, router],
  );

  return (
    <ServiceTypePage
      title="Choose Your"
      titleAccent="Ride"
      subtitle="Chauffeur-driven premium cars for every occasion."
      tiers={tiers}
      imageFit="contain"
      wideCardsOnTablet
      wideImageAspect={CAR_WIDE_PHOTO_ASPECT}
      cropAspects={{
        wide: CAR_WIDE_PHOTO_ASPECT,
      }}
      isLoading={isLoading}
      errorMessage={
        error instanceof Error
          ? error.message
          : error
            ? "Could not load car booking options."
            : undefined
      }
      subcategoryTitle="Choose a car type"
      onSelect={({ tier, subcategory }) =>
        void navigateToListing(tier.key, subcategory?.key, tier.id)
      }
    />
  );
}
