import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import {
  Easing,
  Extrapolation,
  interpolate,
} from "react-native-reanimated";
import { Carousel } from "react-native-reanimated-carousel";
import { themeColors } from "../../lib/theme";
import {
  hasSeenSwipeTutorial,
  markSwipeTutorialSeen,
} from "../../utils/storage";
import SwipeTutorialOverlay from "./SwipeTutorialOverlay";

/** Outer inset for the whole carousel strip (layout provides screen edges). */
const CAROUSEL_HORIZONTAL_PADDING = 0;
/** Same space above and below the "profile N of M" index. */
const INDEX_MARGIN = 12;
/** Active slide card width relative to the carousel viewport. */
const ACTIVE_CARD_WIDTH_RATIO = 0.9;

const filterStyles = StyleSheet.create({
  // Shown over the carousel area until the cards have loaded and settled.
  loaderWrap: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  footerHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 0,
    paddingTop: INDEX_MARGIN,
    paddingBottom: INDEX_MARGIN,
  },
  footerHintText: {
    fontSize: 12,
    lineHeight: Platform.OS === "android" ? 18 : 16,
    includeFontPadding: false,
    flexShrink: 1,
  },
});

/**
 * Phone / tablet listing — one-card swipe carousel with peek on either side.
 *
 * @param {object} props
 * @param {boolean} props.showCarousel
 * @param {import("react").ReactNode} props.emptyState
 * @param {unknown[]} props.carouselData
 * @param {(item: unknown) => import("react").ReactElement} props.renderCard
 * @param {string} props.carouselListKey
 * @param {number} props.carouselSession
 * @param {number} props.carouselStartIndex
 * @param {boolean} props.carouselOriginReady
 * @param {number} props.profilesLength
 * @param {boolean} props.isOnLoadMoreSlide
 * @param {(index: number) => void} props.onSnapToItem
 * @returns {import("react").ReactElement}
 */
export default function BodyguardListingCompactLayout({
  showCarousel,
  emptyState,
  carouselData,
  renderCard,
  carouselListKey,
  carouselSession,
  carouselStartIndex,
  carouselOriginReady,
  profilesLength,
  isOnLoadMoreSlide,
  onSnapToItem,
  subCategory,
}) {
  const colors = themeColors;
  const { width: windowWidth } = useWindowDimensions();
  const [carouselViewport, setCarouselViewport] = useState({
    width: 0,
    height: 0,
  });
  const [carouselIndex, setCarouselIndex] = useState(carouselStartIndex);

  useEffect(() => {
    setCarouselIndex(carouselStartIndex);
  }, [carouselStartIndex, carouselSession]);

  const [showTutorial, setShowTutorial] = useState(false);
  const tutorialCheckedRef = useRef(false);
  const canShowTutorial = showCarousel && carouselOriginReady && profilesLength > 1;

  // First visit only: show the swipe tutorial and persist a flag so it never repeats.
  useEffect(() => {
    if (!canShowTutorial || tutorialCheckedRef.current) return undefined;
    tutorialCheckedRef.current = true;

    let cancelled = false;
    void (async () => {
      const seen = await hasSeenSwipeTutorial();
      if (cancelled || seen) return;
      // The flag is persisted by the listing screen when a sub-category is tapped.
      setShowTutorial(true);
    })();

    return () => {
      cancelled = true;
      // Allow a retry if we unmounted before the check finished.
      tutorialCheckedRef.current = false;
    };
  }, [canShowTutorial]);

  const dismissTutorial = useCallback(() => setShowTutorial(false), []);

  // "Got it": close and persist the flag (localStorage / AsyncStorage + SecureStore).
  const confirmTutorial = useCallback(() => {
    setShowTutorial(false);
    void markSwipeTutorialSeen();
  }, []);

  // Needs 2+ loaded profiles for the current sub-category and city; hide if that stops being true.
  useEffect(() => {
    if (!canShowTutorial) setShowTutorial(false);
  }, [canShowTutorial]);

  // Picking another sub-category means the user has moved on — close the tutorial.
  useEffect(() => {
    setShowTutorial(false);
  }, [subCategory]);

  const viewportWidth = carouselViewport.width || windowWidth;
  const itemSize = Math.max(1, viewportWidth);
  const activeCardWidth = Math.round(itemSize * ACTIVE_CARD_WIDTH_RATIO);
  const sideOffset = Math.min(72, Math.max(36, viewportWidth * 0.1));

  const handleCarouselLayout = useCallback((event) => {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) return;

    // Always follow the real layout so the cards can never overlap the footer
    // or the city filter below them.
    setCarouselViewport((current) => {
      if (current.width === width && current.height === height) {
        return current;
      }
      return { width, height };
    });
  }, []);

  const handleCarouselSnap = useCallback(
    (index) => {
      setCarouselIndex(index);
      onSnapToItem(index);
    },
    [onSnapToItem],
  );

  const itemAnimation = useCallback(
    (progress) => {
      "worklet";

      return {
        transform: [
          {
            translateX: interpolate(
              progress,
              [-1, 0, 1],
              [-sideOffset, 0, sideOffset],
              Extrapolation.CLAMP,
            ),
          },
          {
            scale: interpolate(
              progress,
              [-1, 0, 1],
              [0.92, 1, 0.92],
              Extrapolation.CLAMP,
            ),
          },
        ],
        // Only the immediate neighbours peek out behind the active card. Cards two
        // or more steps away share the neighbour's clamped offset, so hide them and
        // keep them below the neighbour so they can never show through.
        opacity: interpolate(
          progress,
          [-2, -1, 0, 1, 2],
          [0, 1, 1, 1, 0],
          Extrapolation.CLAMP,
        ),
        zIndex: interpolate(
          progress,
          [-2, -1, 0, 1, 2],
          [0, 1, 8, 1, 0],
          Extrapolation.CLAMP,
        ),
      };
    },
    [sideOffset],
  );

  const renderCarouselItem = useCallback(
    ({ item }) => (
      <View
        style={{
          width: itemSize,
          height: carouselViewport.height,
          alignItems: "center",
          justifyContent: "center",
          paddingVertical: 0,
        }}
      >
        <View
          style={{
            width: activeCardWidth,
            height: "100%",
            maxHeight: carouselViewport.height,
          }}
        >
          {renderCard(item)}
        </View>
      </View>
    ),
    [activeCardWidth, carouselViewport.height, itemSize, renderCard],
  );

  const safeCarouselStartIndex = Math.min(
    carouselStartIndex,
    Math.max(0, carouselData.length - 1),
  );

  // The carousel's first frames can draw cards before their animation progress
  // and measured sizes settle. Keep it transparent (opacity only — layout size is
  // untouched) until it has had a moment to settle, then show it.
  const carouselKey = `bodyguard-compact-${carouselListKey}-${carouselSession}`;
  const carouselMounted = carouselViewport.height > 0 && carouselOriginReady;
  const [settledKey, setSettledKey] = useState(null);

  useEffect(() => {
    if (!showCarousel || !carouselMounted) return undefined;

    let inner;
    let timer;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        timer = setTimeout(() => setSettledKey(carouselKey), 60);
      });
    });

    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
      if (timer) clearTimeout(timer);
    };
  }, [carouselKey, carouselMounted, showCarousel]);

  const carouselSettled = settledKey === carouselKey;

  if (!showCarousel) {
    return <View className="flex-1">{emptyState}</View>;
  }

  return (
    <View className="min-h-0 flex-1">
      <View
        className="min-h-0 flex-1"
        style={{
          overflow: "visible",
          paddingHorizontal: CAROUSEL_HORIZONTAL_PADDING,
        }}
      >
        <View
          className="min-h-0 flex-1"
          style={{ overflow: "visible" }}
          onLayout={handleCarouselLayout}
        >
          {carouselMounted ? (
            <Carousel
              key={carouselKey}
              data={carouselData}
              renderItem={renderCarouselItem}
              keyExtractor={(item) => item.id}
              loop={false}
              defaultIndex={safeCarouselStartIndex}
              itemSize={itemSize}
              snapMode="page"
              overscrollEnabled
              scrollAnimationDuration={280}
              animation={{
                type: "timing",
                duration: 280,
                easing: Easing.out(Easing.cubic),
              }}
              renderWindowSize={3}
              itemAnimation={itemAnimation}
              onSnapToItem={handleCarouselSnap}
              contentContainerStyle={{ overflow: "visible" }}
              style={{
                width: viewportWidth,
                height: carouselViewport.height,
                overflow: "visible",
                opacity: carouselSettled ? 1 : 0,
              }}
            />
          ) : null}

          {carouselSettled ? null : (
            <View pointerEvents="none" style={filterStyles.loaderWrap}>
              <BubbleBufferLoader />
            </View>
          )}
        </View>
      </View>

      <View
        style={[
          filterStyles.footerHint,
          { backgroundColor: colors.background },
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[filterStyles.footerHintText, { color: colors.muted }]}
        >
          {isOnLoadMoreSlide
            ? "Load more · swipe back to previous profiles"
            : `Swipe left or right · profile ${carouselIndex + 1} of ${profilesLength}`}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="chevron-back" size={14} color={colors.muted} />
          <Ionicons name="chevron-forward" size={14} color={colors.muted} />
        </View>
      </View>
      {showTutorial ? <SwipeTutorialOverlay onDismiss={dismissTutorial} onGotIt={confirmTutorial} /> : null}
    </View>
  );
}
