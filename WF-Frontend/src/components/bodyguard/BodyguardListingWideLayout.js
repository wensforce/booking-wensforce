import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { themeColors } from "../../lib/theme";

const CARDS_PER_ROW = 3;
const ROW_GAP = 16;
const ARROW_SIZE = 40;
const FOOTER_HEIGHT = 36;

/**
 * @param {unknown[]} items
 * @param {number} size
 * @returns {unknown[][]}
 */
function chunkRows(items, size) {
  const rows = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/**
 * Desktop listing — three cards per page with prev/next controls.
 * Uses a plain row (no Reanimated, no horizontal FlatList) so cards keep a
 * real height on web.
 *
 * @param {object} props
 * @param {boolean} props.showCarousel
 * @param {import("react").ReactNode} props.emptyState
 * @param {unknown[]} props.carouselData
 * @param {(item: unknown) => import("react").ReactElement} props.renderCard
 * @param {string} props.carouselListKey
 * @param {number} props.carouselSession
 * @param {number} props.carouselStartIndex
 * @param {number} props.profilesLength
 * @returns {import("react").ReactElement}
 */
export default function BodyguardListingWideLayout({
  showCarousel,
  emptyState,
  carouselData,
  renderCard,
  carouselListKey,
  carouselSession,
  carouselStartIndex,
  profilesLength,
}) {
  const colors = themeColors;
  const { height: windowHeight } = useWindowDimensions();
  const [pageIndex, setPageIndex] = useState(0);

  const rows = useMemo(
    () => chunkRows(carouselData, CARDS_PER_ROW),
    [carouselData],
  );

  const pageCount = Math.max(rows.length, 1);
  const focusedPage = Math.min(
    Math.floor(Math.max(carouselStartIndex, 0) / CARDS_PER_ROW),
    Math.max(0, pageCount - 1),
  );

  useEffect(() => {
    setPageIndex(focusedPage);
  }, [carouselListKey, carouselSession, focusedPage]);

  const safePage = Math.min(pageIndex, pageCount - 1);
  const currentRow = rows[safePage] ?? [];
  const cardHeight = Math.max(
    420,
    Math.min(Math.round(windowHeight * 0.62), 640),
  );

  const goToPage = (nextPage) => {
    setPageIndex(Math.min(Math.max(nextPage, 0), pageCount - 1));
  };

  if (!showCarousel) {
    return <View className="flex-1">{emptyState}</View>;
  }

  return (
    <View className="min-h-0 w-full flex-1">
      <View
        className="w-full flex-row items-center"
        style={{ minHeight: cardHeight, gap: 12 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous profiles"
          disabled={safePage <= 0}
          onPress={() => goToPage(safePage - 1)}
          style={{ width: ARROW_SIZE, height: ARROW_SIZE }}
          className={`items-center justify-center rounded-full border border-white/10 bg-surface active:opacity-80 ${
            safePage <= 0 ? "opacity-30" : ""
          }`}
        >
          <Ionicons name="chevron-back" size={20} color={colors.foreground} />
        </Pressable>

        <View className="min-w-0 flex-1 flex-row" style={{ gap: ROW_GAP, height: cardHeight }}>
          {Array.from({ length: CARDS_PER_ROW }, (_, slot) => {
            const card = currentRow[slot];
            return (
              <View
                key={card?.id ?? `empty-${slot}`}
                style={{ flex: 1, minWidth: 0, height: cardHeight }}
              >
                {card ? renderCard(card) : null}
              </View>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next profiles"
          disabled={safePage >= pageCount - 1}
          onPress={() => goToPage(safePage + 1)}
          style={{ width: ARROW_SIZE, height: ARROW_SIZE }}
          className={`items-center justify-center rounded-full border border-white/10 bg-surface active:opacity-80 ${
            safePage >= pageCount - 1 ? "opacity-30" : ""
          }`}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
        </Pressable>
      </View>

      <View
        className="flex-row items-center justify-between"
        style={{ height: FOOTER_HEIGHT }}
      >
        <Text className="text-xs text-muted">
          {profilesLength === 0
            ? "No profiles"
            : `Page ${safePage + 1} of ${pageCount} · ${profilesLength} profile${
                profilesLength === 1 ? "" : "s"
              }`}
        </Text>
        {pageCount > 1 ? (
          <View className="flex-row items-center gap-1.5">
            {rows.map((_, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Go to page ${index + 1}`}
                onPress={() => goToPage(index)}
                className={`h-1.5 rounded-full ${
                  index === safePage ? "w-5 bg-primary" : "w-1.5 bg-white/20"
                }`}
              />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
