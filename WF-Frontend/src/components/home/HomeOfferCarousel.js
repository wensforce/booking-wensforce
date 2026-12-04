import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { themeColors } from "../../lib/theme";

/** @typedef {{ id: string; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap; accent: string }} OfferSlide */

/** @type {OfferSlide[]} */
const OFFER_SLIDES = [
  {
    id: "event-offer",
    title: "Event Season Offer",
    subtitle: "Book event bodyguards with introductory credits",
    icon: "calendar",
    accent: "#F5B400",
  },
  {
    id: "premium-fleet",
    title: "Premium Fleet",
    subtitle: "Chauffeur packages for corporate travel",
    icon: "car-sport",
    accent: "#60A5FA",
  },
  {
    id: "vip-shield",
    title: "VIP Shield Plan",
    subtitle: "Permanent protection details on request",
    icon: "shield-checkmark",
    accent: "#34D399",
  },
];

const AUTO_PLAY_MS = 4500;

/**
 * @param {object} props
 * @param {number} props.width - Visible carousel width (square slides)
 * @returns {import("react").ReactElement|null}
 */
export default function HomeOfferCarousel({ width }) {
  const pageWidth = width;
  const slideHeight = Math.round(
    Math.min(Math.max(width * 0.48, 140), 220),
  );

  const inactiveDotBorder = themeColors.muted;

  const listRef = useRef(/** @type {FlatList<OfferSlide>|null} */ (null));
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const isUserDraggingRef = useRef(false);
  const autoPlayTimerRef = useRef(/** @type {ReturnType<typeof setInterval>|null} */ (null));

  const scrollToSlide = useCallback((index, animated = true) => {
    const safeIndex =
      ((index % OFFER_SLIDES.length) + OFFER_SLIDES.length) %
      OFFER_SLIDES.length;

    listRef.current?.scrollToIndex({
      index: safeIndex,
      animated,
    });
    activeIndexRef.current = safeIndex;
    setActiveIndex(safeIndex);
  }, []);

  const stopAutoPlay = useCallback(() => {
    if (autoPlayTimerRef.current) {
      clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  const startAutoPlay = useCallback(() => {
    stopAutoPlay();
    autoPlayTimerRef.current = setInterval(() => {
      if (isUserDraggingRef.current) return;
      scrollToSlide(activeIndexRef.current + 1);
    }, AUTO_PLAY_MS);
  }, [scrollToSlide, stopAutoPlay]);

  useEffect(() => {
    if (pageWidth <= 0) return undefined;
    startAutoPlay();
    return stopAutoPlay;
  }, [pageWidth, startAutoPlay, stopAutoPlay]);

  const onMomentumScrollEnd = useCallback(
    (event) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      const safeIndex = Math.min(
        Math.max(index, 0),
        OFFER_SLIDES.length - 1,
      );
      activeIndexRef.current = safeIndex;
      setActiveIndex(safeIndex);
      isUserDraggingRef.current = false;
      startAutoPlay();
    },
    [pageWidth, startAutoPlay],
  );

  const getItemLayout = useCallback(
    (_data, index) => ({
      length: pageWidth,
      offset: pageWidth * index,
      index,
    }),
    [pageWidth],
  );

  if (pageWidth <= 0) {
    return null;
  }

  return (
    <View style={{ width: pageWidth }} className="w-full gap-3">
      <FlatList
        ref={listRef}
        data={OFFER_SLIDES}
        horizontal
        pagingEnabled
        bounces={false}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        snapToInterval={pageWidth}
        snapToAlignment="start"
        disableIntervalMomentum
        getItemLayout={getItemLayout}
        style={{ width: pageWidth, height: slideHeight }}
        onScrollBeginDrag={() => {
          isUserDraggingRef.current = true;
          stopAutoPlay();
        }}
        onMomentumScrollEnd={onMomentumScrollEnd}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({
            offset: info.averageItemLength * info.index,
            animated: false,
          });
          requestAnimationFrame(() => scrollToSlide(info.index, false));
        }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={{ width: pageWidth, height: slideHeight }}>
            <View
              style={{ width: pageWidth, height: slideHeight }}
              className="items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-surface"
            >
              <View
                className="absolute inset-0 opacity-20"
                style={{ backgroundColor: item.accent }}
              />
              <View
                className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-30"
                style={{ backgroundColor: item.accent }}
              />
              <View
                className="absolute -bottom-8 -left-4 h-16 w-16 rounded-full opacity-20"
                style={{ backgroundColor: item.accent }}
              />

              <View className="mb-2 h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-background/80">
                <Ionicons name={item.icon} size={26} color={item.accent} />
              </View>

              <Text className="px-4 text-center text-base font-bold text-foreground">
                {item.title}
              </Text>
              <Text className="mt-1 px-6 text-center text-xs text-muted" numberOfLines={2}>
                {item.subtitle}
              </Text>
            </View>
          </View>
        )}
      />

      <View
        className="flex-row items-center justify-center gap-2.5 pt-1"
        accessibilityRole="tablist"
        accessibilityLabel="Offer slides"
      >
        {OFFER_SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;

          return (
            <View
              key={slide.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Slide ${index + 1} of ${OFFER_SLIDES.length}`}
              style={
                isActive
                  ? {
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: themeColors.primary,
                      borderWidth: 0,
                    }
                  : {
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: "transparent",
                      borderWidth: 1.5,
                      borderColor: inactiveDotBorder,
                    }
              }
            />
          );
        })}
      </View>
    </View>
  );
}
