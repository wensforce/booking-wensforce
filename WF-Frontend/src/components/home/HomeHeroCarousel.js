import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  ImageBackground,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
const slider1 = require("../../assets/images/slider1.png");
const slider2 = require("../../assets/images/slider2.png");
const slider3 = require("../../assets/images/slider3.png");

/** @typedef {{ id: string; eyebrow: string; title: string; titleAccent: string; subtitle: string; ctaLabel: string; image: import("react-native").ImageSourcePropType | string }} HeroSlide */

const HERO_RADIUS = 24;

/** @type {HeroSlide[]} */
const HERO_SLIDES = [
  {
    id: "safety-priority",
    eyebrow: "PREMIUM SECURITY & LUXURY SERVICES",
    title: "Your Safety, ",
    titleAccent: "Our Priority",
    subtitle: "Trusted professionals. Premium services. Now in your city.",
    ctaLabel: "Explore Our Services",
    image: slider1,
  },
  {
    id: "premium-fleet",
    eyebrow: "LUXURY MOBILITY",
    title: "Arrive in ",
    titleAccent: "Style",
    subtitle: "Chauffeur-driven premium cars for every occasion.",
    ctaLabel: "Explore Our Services",
    image: slider2,
  },
  {
    id: "vip-shield",
    eyebrow: "ELITE PROTECTION",
    title: "Security You ",
    titleAccent: "Can Trust",
    subtitle: "Vetted bodyguards and guards for events and premises.",
    ctaLabel: "Explore Our Services",
    image: slider3,
  },
];

/**
 * @param {import("react-native").ImageSourcePropType | string} image
 * @returns {import("react-native").ImageSourcePropType | null}
 */
function resolveImageSource(image) {
  if (image == null || image === "") {
    return null;
  }

  return typeof image === "string" ? { uri: image } : image;
}

/**
 * Clip the moving slides with a static mask so rounded corners stay round
 * during autoplay (web overflow:auto otherwise shows square edges mid-swipe).
 *
 * @param {number} width
 * @param {number} height
 * @returns {import("react-native").ViewStyle}
 */
function clipFrameStyle(width, height, radius = HERO_RADIUS) {
  return {
    width,
    height,
    borderRadius: radius,
    overflow: "hidden",
    ...(Platform.OS === "web"
      ? {
          WebkitMaskImage: "radial-gradient(white, black)",
          maskImage: "radial-gradient(white, black)",
        }
      : {}),
  };
}

/** @typedef {"sm" | "md" | "lg"} HeroSize */

/**
 * @param {number} width
 * @param {number} height
 * @returns {HeroSize}
 */
function getHeroSize(width, height) {
  if (width < 520 || height < 260) {
    return "sm";
  }
  if (width < 860 || height < 340) {
    return "md";
  }
  return "lg";
}

/**
 * Type and spacing so copy stays bottom-left as the hero scales.
 *
 * @param {HeroSize} size
 * @param {number} width
 * @returns {{
 *   pad: number;
 *   gap: number;
 *   copyMaxWidth: number;
 *   eyebrowSize: number;
 *   titleSize: number;
 *   subtitleSize: number;
 *   ctaSize: number;
 *   playSize: number;
 *   playIcon: number;
 *   controlSize: number;
 *   controlIcon: number;
 *   counterSize: number;
 *   radius: number;
 * }}
 */
function getHeroMetrics(size, width) {
  const scale = width > 0 ? Math.min(1.15, Math.max(0.88, width / 640)) : 1;

  if (size === "sm") {
    return {
      pad: Math.round(16 * scale),
      gap: 6,
      copyMaxWidth: Math.min(width * 0.72, 280),
      eyebrowSize: 8,
      titleSize: 20,
      subtitleSize: 11,
      ctaSize: 11,
      playSize: 26,
      playIcon: 12,
      controlSize: 28,
      controlIcon: 14,
      counterSize: 11,
      radius: 18,
    };
  }

  if (size === "md") {
    return {
      pad: Math.round(20 * scale),
      gap: 8,
      copyMaxWidth: Math.min(width * 0.62, 380),
      eyebrowSize: 9,
      titleSize: 26,
      subtitleSize: 12,
      ctaSize: 12,
      playSize: 32,
      playIcon: 14,
      controlSize: 32,
      controlIcon: 16,
      counterSize: 12,
      radius: 20,
    };
  }

  return {
    pad: Math.round(28 * scale),
    gap: 10,
    copyMaxWidth: Math.min(width * 0.5, 480),
    eyebrowSize: 10,
    titleSize: 32,
    subtitleSize: 14,
    ctaSize: 13,
    playSize: 36,
    playIcon: 16,
    controlSize: 36,
    controlIcon: 18,
    counterSize: 13,
    radius: 24,
  };
}

/**
 * @param {object} props
 * @param {number} props.width
 * @param {number} props.height
 * @param {() => void} [props.onExplorePress]
 * @returns {import("react").ReactElement|null}
 */
export default function HomeHeroCarousel({ width, height, onExplorePress }) {
  const listRef = useRef(/** @type {FlatList<HeroSlide>|null} */ (null));
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToSlide = useCallback(
    (index) => {
      const safeIndex =
        ((index % HERO_SLIDES.length) + HERO_SLIDES.length) %
        HERO_SLIDES.length;
      listRef.current?.scrollToIndex({ index: safeIndex, animated: true });
      setActiveIndex(safeIndex);
    },
    [],
  );

  useEffect(() => {
    if (width <= 0 || height <= 0) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % HERO_SLIDES.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [width, height]);

  const getItemLayout = useCallback(
    (_data, index) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width],
  );

  if (width <= 0 || height <= 0) {
    return null;
  }

  const slideCounter = `${String(activeIndex + 1).padStart(2, "0")} / ${String(HERO_SLIDES.length).padStart(2, "0")}`;
  const size = getHeroSize(width, height);
  const metrics = getHeroMetrics(size, width);
  const clipStyle = clipFrameStyle(width, height, metrics.radius);

  return (
    <View style={{ width, height }} className="relative w-full">
      <View style={clipStyle} pointerEvents="box-none">
        <FlatList
          ref={listRef}
          data={HERO_SLIDES}
          horizontal
          pagingEnabled
          bounces={false}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          snapToInterval={width}
          snapToAlignment="start"
          disableIntervalMomentum
          getItemLayout={getItemLayout}
          style={clipStyle}
          onMomentumScrollEnd={(event) => {
            const index = Math.round(event.nativeEvent.contentOffset.x / width);
            setActiveIndex(
              Math.min(Math.max(index, 0), HERO_SLIDES.length - 1),
            );
          }}
          onScrollToIndexFailed={(info) => {
            listRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: false,
            });
          }}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={{ width, height }}>
              <SlideFrame height={height} width={width} image={item.image}>
                <View
                  className="absolute bottom-0 left-0"
                  style={{
                    padding: metrics.pad,
                    paddingRight: metrics.pad + metrics.controlSize * 3,
                    maxWidth: metrics.copyMaxWidth + metrics.pad * 2,
                    gap: metrics.gap,
                  }}
                >
                  <Text
                    className="font-semibold tracking-[0.18em] text-white/90"
                    style={{ fontSize: metrics.eyebrowSize }}
                    numberOfLines={1}
                  >
                    {item.eyebrow}
                  </Text>
                  <Text
                    className="font-bold text-white"
                    style={{
                      fontSize: metrics.titleSize,
                      lineHeight: metrics.titleSize + 4,
                    }}
                  >
                    {item.title}
                    <Text className="text-primary">{item.titleAccent}</Text>
                  </Text>
                  <Text
                    className="text-white/85"
                    style={{
                      fontSize: metrics.subtitleSize,
                      lineHeight: metrics.subtitleSize + 4,
                    }}
                    numberOfLines={2}
                  >
                    {item.subtitle}
                  </Text>
                  {onExplorePress ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={item.ctaLabel}
                      onPress={onExplorePress}
                      className="mt-1 flex-row items-center self-start rounded-full bg-white active:opacity-90"
                      style={{
                        paddingVertical: 4,
                        paddingLeft: 4,
                        paddingRight: 12,
                        gap: 8,
                      }}
                    >
                      <View
                        className="items-center justify-center rounded-full bg-primary"
                        style={{
                          width: metrics.playSize,
                          height: metrics.playSize,
                        }}
                      >
                        <Ionicons
                          name="play"
                          size={metrics.playIcon}
                          color="#0B0B0B"
                        />
                      </View>
                      <Text
                        className="font-bold text-neutral-900"
                        style={{ fontSize: metrics.ctaSize }}
                      >
                        {item.ctaLabel}
                      </Text>
                    </Pressable>
                  ) : (
                    <View
                      className="mt-1 flex-row items-center self-start rounded-full bg-white"
                      style={{
                        paddingVertical: 4,
                        paddingLeft: 4,
                        paddingRight: 12,
                        gap: 8,
                      }}
                    >
                      <View
                        className="items-center justify-center rounded-full bg-primary"
                        style={{
                          width: metrics.playSize,
                          height: metrics.playSize,
                        }}
                      >
                        <Ionicons
                          name="play"
                          size={metrics.playIcon}
                          color="#0B0B0B"
                        />
                      </View>
                      <Text
                        className="font-bold text-neutral-900"
                        style={{ fontSize: metrics.ctaSize }}
                      >
                        {item.ctaLabel}
                      </Text>
                    </View>
                  )}
                </View>
              </SlideFrame>
            </View>
          )}
        />
      </View>

      <View
        className="absolute flex-row items-center"
        style={{
          right: metrics.pad,
          bottom: metrics.pad,
          gap: 8,
        }}
        pointerEvents="box-none"
      >
        <Text
          className="font-medium text-white/90"
          style={{ fontSize: metrics.counterSize }}
        >
          {slideCounter}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous slide"
          onPress={() => scrollToSlide(activeIndex - 1)}
          className="items-center justify-center rounded-full border border-white/30 bg-black/40 active:opacity-80"
          style={{ width: metrics.controlSize, height: metrics.controlSize }}
        >
          <Ionicons
            name="chevron-back"
            size={metrics.controlIcon}
            color="#FFFFFF"
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next slide"
          onPress={() => scrollToSlide(activeIndex + 1)}
          className="items-center justify-center rounded-full border border-white/30 bg-black/40 active:opacity-80"
          style={{ width: metrics.controlSize, height: metrics.controlSize }}
        >
          <Ionicons
            name="chevron-forward"
            size={metrics.controlIcon}
            color="#FFFFFF"
          />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Square slide fill — rounding is applied by the static parent clip.
 *
 * @param {object} props
 * @param {number} props.width
 * @param {number} props.height
 * @param {import("react-native").ImageSourcePropType | string} props.image
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
function SlideFrame({ width, height, image, children }) {
  const overlay = (
    <View className="absolute inset-0 bg-black/45" pointerEvents="none" />
  );

  const imageSource = resolveImageSource(image);

  if (imageSource) {
    return (
      <ImageBackground
        source={imageSource}
        resizeMode="cover"
        style={{ width, height }}
      >
        {overlay}
        <View className="absolute inset-0">{children}</View>
      </ImageBackground>
    );
  }

  return (
    <View style={{ width, height, backgroundColor: "#171717" }}>
      {overlay}
      <View className="absolute inset-0">{children}</View>
    </View>
  );
}
