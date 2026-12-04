import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

/** Uniform tile height for the 1×n service row on phone / tablet. */
export const HOME_SERVICE_COMPACT_CARD_HEIGHT = 76;

/** Each tile is slightly wider than its grid slot (centered, overlaps gap a little). */
const CARD_WIDTH_SCALE = 1.08;

const LABEL_FONT_SIZE = 10;
const LABEL_LINE_HEIGHT = 12;
const LABEL_MAX_LINES = 2;
const LABEL_HEIGHT = LABEL_LINE_HEIGHT * LABEL_MAX_LINES;

/**
 * Phone / tablet service tile — S3 icon + label.
 *
 * @param {object} props
 * @param {import("expo-image").ImageSource} [props.iconImage]
 * @param {string} props.title
 * @param {() => void} [props.onPress]
 * @returns {import("react").ReactElement}
 */
export default function HomeServiceCompactCard({ iconImage, title, onPress }) {
  const [slotWidth, setSlotWidth] = useState(0);
  const [iconSize, setIconSize] = useState(28);

  const cardWidth = useMemo(() => {
    if (slotWidth <= 0) {
      return undefined;
    }

    return Math.round(slotWidth * CARD_WIDTH_SCALE);
  }, [slotWidth]);

  return (
    <View
      className="w-full items-center"
      onLayout={(event) => {
        const next = Math.floor(event.nativeEvent.layout.width);
        if (next > 0 && next !== slotWidth) {
          setSlotWidth(next);
        }
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        disabled={!onPress}
        style={{
          width: cardWidth,
          height: HOME_SERVICE_COMPACT_CARD_HEIGHT,
        }}
        className="items-center justify-center bg-transparent active:opacity-80"
      >
        <View className="h-full w-full items-center gap-1">
          <View
            className="w-full flex-1 items-center justify-center bg-transparent"
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              const next = Math.floor(Math.min(width, height));
              if (next >= 24 && next !== iconSize) {
                setIconSize(next);
              }
            }}
          >
            {iconImage ? (
              <Image
                source={iconImage}
                style={{ width: iconSize, height: iconSize }}
                contentFit="contain"
                accessibilityIgnoresInvertColors
              />
            ) : null}
          </View>
          <View
            className="w-full items-center justify-start px-0.5"
            style={{ height: LABEL_HEIGHT, minHeight: LABEL_HEIGHT }}
          >
            <Text
              className="w-full text-center font-semibold text-neutral-900"
              style={{
                fontSize: LABEL_FONT_SIZE,
                lineHeight: LABEL_LINE_HEIGHT,
                ...(Platform.OS === "web"
                  ? {
                      overflowWrap: "break-word",
                      wordBreak: "normal",
                    }
                  : null),
              }}
              numberOfLines={LABEL_MAX_LINES}
            >
              {title}
            </Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
