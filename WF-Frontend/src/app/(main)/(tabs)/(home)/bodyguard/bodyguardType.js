import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import ServiceTypePage from "../../../../../components/services/ServiceTypePage";
import { useCategories } from "../../../../../hooks/useCategories";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import { navigateWhenReady, prefetchRoute } from "../../../../../lib/navigateWhenReady";
import { serviceTiersFromCategories } from "../../../../../lib/serviceTiersFromCategories";

const LISTING_PATH = "/(main)/(tabs)/(home)/bodyguard/bodyguard.listing";

/** Phone card photo. Matches the full-body portraits on this screen. */
const BODYGUARD_PHOTO_ASPECT = [1, 2];
/** Desktop card photo. */
const BODYGUARD_WIDE_PHOTO_ASPECT = [16, 9];

/**
 * @param {string} slug
 * @returns {"permanent" | "event"}
 */
function listingCategoryFromSlug(slug) {
  return slug.includes("permanent") ? "permanent" : "event";
}

/**
 * @param {string} slug
 * @returns {string}
 */
function listingSubcategoryFromSlug(slug) {
  const value = slug.toLowerCase();
  if (value.includes("unarmed")) return "unarmed";
  if (value.includes("armed")) return "armed";
  return slug;
}

function loadErrorMessage(error, fallback) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (error) {
    return fallback;
  }
  return undefined;
}

/**
 * Bodyguard service tier selection screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function BodyguardTypeScreen() {
  const router = useRouter();
  const [isNavigating, setIsNavigating] = useState(false);
  const productId = useProductIdParam();
  const { categories, isLoading, error } = useCategories(productId, "bodyguard");

  useEffect(() => {
    prefetchRoute(router, LISTING_PATH);
  }, [router]);

  const navigateToListing = useCallback(
    async (tierKey, subcategory, categoryId) => {
      if (isNavigating) return;

      setIsNavigating(true);

      const href = {
        pathname: LISTING_PATH,
        params: {
          category: listingCategoryFromSlug(tierKey),
          ...(productId ? { productId } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(subcategory
            ? { sub_category: listingSubcategoryFromSlug(subcategory) }
            : {}),
        },
      };

      await prefetchRoute(router, href);

      navigateWhenReady(() => {
        router.push(href);
        setIsNavigating(false);
      });
    },
    [isNavigating, productId, router],
  );

  const tiers = useMemo(
    () => serviceTiersFromCategories(categories),
    [categories],
  );

  return (
    <ServiceTypePage
      title="Choose Your"
      titleAccent="Protection"
      subtitle="Professional protection tailored to your needs."
      tiers={tiers}
      imageFit="contain"
      wideCardsOnTablet
      wideImageAspect={BODYGUARD_WIDE_PHOTO_ASPECT}
      cropAspects={{
        image: BODYGUARD_PHOTO_ASPECT,
        wide: BODYGUARD_WIDE_PHOTO_ASPECT,
      }}
      isLoading={isLoading}
      errorMessage={loadErrorMessage(error, "Could not load bodyguard options.")}
      subcategoryTitle="Choose Bodyguard Type"
      onSelect={({ tier, subcategory }) =>
        void navigateToListing(tier.key, subcategory?.key, tier.id)
      }
    />
  );
}
