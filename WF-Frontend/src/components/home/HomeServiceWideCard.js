import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

/** @typedef {"sm" | "md" | "lg"} CardSize */

/**
 * @param {number} width
 * @param {number} height
 * @returns {CardSize}
 */
function getCardSize(width, height) {
  if (width <= 0 || height <= 0) {
    return "md";
  }

  if (width < 180 || height < 170) {
    return "sm";
  }

  if (width < 250 || height < 220) {
    return "md";
  }

  return "lg";
}

/**
 * Type and spacing that keep copy in the bottom-left as the card scales.
 *
 * @param {CardSize} size
 * @param {number} width
 * @returns {{
 *   pad: number;
 *   arrow: number;
 *   arrowBox: number;
 *   titleSize: number;
 *   bodySize: number;
 *   titleLines: number;
 *   bodyLines: number;
 *   gap: number;
 * }}
 */
function getCopyMetrics(size, width) {
  const scale = width > 0 ? Math.min(1.2, Math.max(0.9, width / 220)) : 1;

  if (size === "sm") {
    return {
      pad: Math.round(8 * scale),
      arrow: 11,
      arrowBox: 22,
      titleSize: 11,
      bodySize: 9,
      titleLines: 2,
      bodyLines: 1,
      gap: 2,
    };
  }

  if (size === "lg") {
    return {
      pad: Math.round(14 * scale),
      arrow: 14,
      arrowBox: 28,
      titleSize: 14,
      bodySize: 11,
      titleLines: 1,
      bodyLines: 2,
      gap: 4,
    };
  }

  return {
    pad: Math.round(10 * scale),
    arrow: 12,
    arrowBox: 24,
    titleSize: 12,
    bodySize: 10,
    titleLines: 1,
    bodyLines: 2,
    gap: 3,
  };
}

/**
 * Desktop / laptop service card — fill image, copy, and CTA (no icon).
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} props.description
 * @param {import("expo-image").ImageSource} [props.image]
 * @param {() => void} [props.onPress]
 * @param {boolean} [props.bounded=false] - Fill a fixed-size parent (2×2 grid).
 * @returns {import("react").ReactElement}
 */
export default function HomeServiceWideCard({
  title,
  description,
  image,
  onPress,
  bounded = false,
}) {
  const [size, setSize] = useState(/** @type {CardSize} */ ("md"));
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const metrics = useMemo(
    () => getCopyMetrics(size, frame.width),
    [size, frame.width],
  );
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [image]);

  const showImage =
    Boolean(image) &&
    !imageFailed &&
    frame.width > 0 &&
    frame.height > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={!onPress}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width <= 0 || height <= 0) {
          return;
        }

        if (
          Math.abs(width - frame.width) > 1 ||
          Math.abs(height - frame.height) > 1
        ) {
          setFrame({ width, height });
        }

        const next = getCardSize(width, height);
        if (next !== size) {
          setSize(next);
        }
      }}
      className={`relative overflow-hidden active:opacity-90 ${
        bounded
          ? "h-full w-full rounded-2xl"
          : "min-h-0 min-w-0 flex-1 self-stretch rounded-2xl"
      }`}
    >
      <View
        className="absolute inset-0 overflow-hidden"
        style={{ pointerEvents: "none" }}
      >
        {showImage ? (
          <Image
            source={image}
            contentFit="fill"
            className="absolute left-0 top-0"
            style={{ width: frame.width, height: frame.height }}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View className="h-full w-full items-center justify-center bg-neutral-800 px-3">
            <Text className="text-center text-sm font-medium text-white/75">
              Image missing
            </Text>
          </View>
        )}
      </View>

      <View
        className="absolute inset-0 bg-black/35"
        style={{ pointerEvents: "none" }}
      />

      <View
        className="absolute bottom-0 left-0 right-0 flex-row items-end"
        style={{ padding: metrics.pad, pointerEvents: "none" }}
      >
        <View className="min-w-0 flex-1" style={{ gap: metrics.gap, paddingRight: 8 }}>
          <Text
            className="font-bold text-white"
            style={{
              fontSize: metrics.titleSize,
              lineHeight: metrics.titleSize + 3,
            }}
            numberOfLines={metrics.titleLines}
          >
            {title}
          </Text>
          <Text
            className="text-white/80"
            style={{ fontSize: metrics.bodySize, lineHeight: metrics.bodySize + 3 }}
            numberOfLines={metrics.bodyLines}
          >
            {description}
          </Text>
        </View>

        <View
          className="shrink-0 items-center justify-center rounded-full bg-white/15"
          style={{ width: metrics.arrowBox, height: metrics.arrowBox }}
        >
          <Ionicons name="arrow-forward" size={metrics.arrow} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}
