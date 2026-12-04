import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useResolvedCatalogAssets } from "../../hooks/useResolvedImageSources";
import { useProducts } from "../../hooks/useProducts";
import { getHomeContentWidthEstimate } from "../../lib/responsiveSize";
import { useCompactTabBarHeight } from "../../lib/useIsWideAppLayout";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import HomeHeroCarousel from "./HomeHeroCarousel";
import HomeServiceCompactCard from "./HomeServiceCompactCard";
import { homeServicesFromProducts } from "./homeServices";

const SERVICE_TILE_GAP = 6;
const SERVICE_COLUMNS = 4;
/**
 * Extra space above and below the hero slideshow. With the 12px content top
 * padding and the 12px section gap, the space is equal on both sides.
 */
const HERO_VERTICAL_MARGIN = 10;

/**
 * @typedef {import("./homeServices").HomeService} HomeService
 */

/**
 * Phone / tablet home — scrollable hero + compact service tile row.
 *
 * @param {object} props
 * @param {(target: import("./homeServices").ProductTypeRoute) => void} [props.navigateToProductType]
 * @returns {import("react").ReactElement}
 */
export default function HomeCompactLayout({ navigateToProductType }) {
  const { width: windowWidth } = useWindowDimensions();
  const tabBarHeight = useCompactTabBarHeight();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const { products, isLoading, error } = useProducts();

  useFocusEffect(
    useCallback(() => {
      setMeasuredWidth(0);
    }, []),
  );
  const visibleServices = useMemo(
    () => homeServicesFromProducts(products, navigateToProductType),
    [products, navigateToProductType],
  );
  const catalogAssetItems = useMemo(
    () =>
      visibleServices.map((service) => ({
        key: service.key,
        imageKey: service.imageKey,
        iconKey: service.iconKey,
      })),
    [visibleServices],
  );
  const { iconSources: serviceIcons } =
    useResolvedCatalogAssets(catalogAssetItems);
  const contentWidth =
    measuredWidth > 0
      ? measuredWidth
      : getHomeContentWidthEstimate(windowWidth);

  const serviceGap = contentWidth >= 640 ? 10 : SERVICE_TILE_GAP;
  const serviceColumns = Math.min(
    SERVICE_COLUMNS,
    Math.max(visibleServices.length, 1),
  );
  const serviceTileWidth =
    contentWidth > 0
      ? (contentWidth - serviceGap * (serviceColumns - 1)) / serviceColumns
      : undefined;
  const compactHeroHeight = Math.round(
    Math.min(
      Math.max(contentWidth * (contentWidth >= 640 ? 0.36 : 0.44), 176),
      248,
    ),
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-neutral-600">
          {error.message ?? "Could not load services."}
        </Text>
      </View>
    );
  }

  return (
    <View className="w-full flex-1 bg-white">
      <ScrollView
        className="flex-1 bg-white"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="w-full grow pt-3"
        contentContainerStyle={{ paddingBottom: tabBarHeight + 16 }}
      >
        <View
          className="w-full gap-3"
          onLayout={(event) => {
            const nextWidth = Math.floor(event.nativeEvent.layout.width);
            if (nextWidth <= 0) return;

            setMeasuredWidth((current) =>
              Math.abs(current - nextWidth) > 1 ? nextWidth : current,
            );
          }}
        >
          {contentWidth > 0 ? (
            <>
              <View style={{ marginVertical: HERO_VERTICAL_MARGIN }}>
                <HomeHeroCarousel
                  width={contentWidth}
                  height={compactHeroHeight}
                />
              </View>

              <View className="w-full gap-2.5">
                <Text
                  className="text-base font-bold text-neutral-900"
                  numberOfLines={1}
                >
                  Choose Your Service
                </Text>

                <View
                  className="w-full flex-row flex-nowrap items-start"
                  style={{ gap: serviceGap }}
                >
                  {visibleServices.map((service) => (
                    <View
                      key={service.key}
                      style={{ width: serviceTileWidth }}
                    >
                      <HomeServiceCompactCard
                        iconImage={serviceIcons[service.key]}
                        title={service.title}
                        onPress={service.onPress}
                      />
                    </View>
                  ))}
                </View>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
