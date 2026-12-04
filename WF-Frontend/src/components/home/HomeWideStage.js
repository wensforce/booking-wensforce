import { useMemo, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { useResolvedCatalogAssets } from "../../hooks/useResolvedImageSources";
import { useProducts } from "../../hooks/useProducts";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { HOME_SHELL_BACKGROUND } from "../layout/ScreenContainer";
import HomeHeroCarousel from "./HomeHeroCarousel";
import HomeServiceWideCard from "./HomeServiceWideCard";
import { homeServicesFromProducts } from "./homeServices";
import { ScrollEnter, useScrollEnterPlay } from "./homeScrollEnter";

export const HOME_WIDE_CARD_COLUMNS = 4;
export const HOME_WIDE_CARD_GAP = 12;

const SERVICE_COLUMNS = HOME_WIDE_CARD_COLUMNS;
const SERVICE_GAP = HOME_WIDE_CARD_GAP;

/**
 * First wide-home screen — hero and services, one viewport tall.
 *
 * @param {object} props
 * @param {number} props.height Visible height of the home pane, in px.
 * @param {(target: import("./homeServices").ProductTypeRoute) => void} [props.navigateToProductType]
 * @returns {import("react").ReactElement}
 */
export default function HomeWideStage({ height, navigateToProductType }) {
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });
  const [gridSize, setGridSize] = useState({ width: 0, height: 0 });
  const servicesRef = useRef(null);
  const { play: servicesPlay, onHostLayout: onServicesLayout } =
    useScrollEnterPlay(servicesRef, { center: false });
  const { products, isLoading, error } = useProducts();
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
  const { imageSources: serviceImages } =
    useResolvedCatalogAssets(catalogAssetItems);

  const serviceColumns = Math.min(
    SERVICE_COLUMNS,
    Math.max(visibleServices.length, 1),
  );
  const serviceRows = Math.max(
    1,
    Math.ceil(visibleServices.length / serviceColumns),
  );
  const singleRow = visibleServices.length <= serviceColumns;
  const serviceTileWidth =
    gridSize.width > 0
      ? Math.floor(
          (gridSize.width - SERVICE_GAP * (serviceColumns - 1)) /
            serviceColumns,
        )
      : undefined;
  const serviceTileHeight =
    gridSize.height > 0
      ? (gridSize.height - SERVICE_GAP * (serviceRows - 1)) / serviceRows
      : undefined;

  const frameStyle = height > 0 ? { height } : { minHeight: "100%" };

  if (isLoading) {
    return (
      <View
        className="w-full items-center justify-center"
        style={[{ backgroundColor: HOME_SHELL_BACKGROUND }, frameStyle]}
      >
        <BubbleBufferLoader />
      </View>
    );
  }

  if (error) {
    return (
      <View
        className="w-full items-center justify-center px-6"
        style={[{ backgroundColor: HOME_SHELL_BACKGROUND }, frameStyle]}
      >
        <Text className="text-center text-neutral-600">
          {error.message ?? "Could not load services."}
        </Text>
      </View>
    );
  }

  return (
    <View
      className="w-full py-6"
      style={[{ backgroundColor: HOME_SHELL_BACKGROUND }, frameStyle]}
    >
      <View className="min-h-0 flex-1" style={wideContentColumnStyle()}>
        <View
          className="w-full"
          style={{ flex: 1.15 }}
          onLayout={(event) => {
            const { width, height: nextHeight } = event.nativeEvent.layout;
            if (width > 0 && nextHeight > 0) {
              setHeroSize({ width, height: nextHeight });
            }
          }}
        >
          <HomeHeroCarousel width={heroSize.width} height={heroSize.height} />
        </View>

        <View className="mt-6 min-h-0 flex-1">
          <View className="mb-4 max-w-xl gap-1.5">
            <View className="flex-row items-center gap-2">
              <View className="h-0.5 w-6 rounded-full bg-primary" />
              <Text className="text-xs font-bold tracking-[0.18em] text-neutral-600">
                OUR SERVICES
              </Text>
            </View>
            <Text className="text-3xl font-bold text-neutral-900">
              Choose Your Service
            </Text>
            <Text className="text-base text-neutral-600">
              Select a service to explore trusted professionals in your area.
            </Text>
          </View>

          <View
            ref={servicesRef}
            collapsable={false}
            className={`min-h-0 w-full flex-1 flex-row ${
              singleRow ? "" : "flex-wrap content-start"
            }`}
            style={{ gap: SERVICE_GAP }}
            onLayout={(event) => {
              onServicesLayout();
              const { width, height: nextHeight } = event.nativeEvent.layout;
              if (width > 0 && nextHeight > 0) {
                setGridSize({ width, height: nextHeight });
              }
            }}
          >
            {visibleServices.map((service, index) => {
              const tileStyle = singleRow
                ? { flex: 1, minWidth: 0, height: serviceTileHeight }
                : { width: serviceTileWidth, height: serviceTileHeight };
              const card = (
                <HomeServiceWideCard
                  bounded
                  title={service.title}
                  description={service.description}
                  image={serviceImages[service.key]}
                  onPress={service.onPress}
                />
              );

              if (Platform.OS !== "web") {
                return (
                  <View key={service.key} style={tileStyle}>
                    {card}
                  </View>
                );
              }

              return (
                <ScrollEnter
                  key={service.key}
                  index={index}
                  play={servicesPlay}
                  rise
                  style={tileStyle}
                >
                  {card}
                </ScrollEnter>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}
