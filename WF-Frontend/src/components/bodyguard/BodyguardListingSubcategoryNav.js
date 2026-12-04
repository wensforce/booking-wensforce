import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { isNative } from "../../lib/platformSwitch";

/** Fallback when catalog sub-categories have not loaded yet. */
export const BODYGUARD_SUBCATEGORY_TABS = [
  { key: "armed", label: "Armed" },
  { key: "unarmed", label: "Unarmed" },
];

const TRACK_PADDING = 4;
const TAB_PADDING_X = 16;

/** One line, full spelling. The capsule width is the measured label, so this does not ellipsize. */
const FULL_LABEL_STYLE = {
  flexShrink: 0,
  ...(Platform.OS === "web"
    ? { whiteSpace: "nowrap", overflow: "visible", textOverflow: "clip" }
    : null),
};

/**
 * @param {string|undefined} value
 * @returns {string|undefined}
 */
export function normalizeBodyguardSubcategory(value) {
  if (!value || typeof value !== "string") return undefined;

  const slug = value.trim().toLowerCase();
  if (!slug) return undefined;
  if (slug.includes("unarmed")) return "unarmed";
  if (slug.includes("armed")) return "armed";
  return slug;
}

/**
 * Sub-category capsules sized to each label. The row stays centered. When the
 * selected capsule is outside that view, the row scrolls so it is the first one.
 *
 * @param {object} props
 * @param {string|undefined} props.activeKey
 * @param {(key: string) => void} props.onSelect
 * @param {{ key: string; label: string }[]} props.items - Catalog sub-categories
 * @returns {import("react").ReactElement}
 */
export default function BodyguardListingSubcategoryNav({
  activeKey,
  onSelect,
  items = BODYGUARD_SUBCATEGORY_TABS,
}) {
  const scrollRef = useRef(null);
  const translateX = useRef(new Animated.Value(0)).current;
  const [viewportWidth, setViewportWidth] = useState(0);
  /** @type {[Record<string, number>, import("react").Dispatch<import("react").SetStateAction<Record<string, number>>>]} */
  const [contentWidths, setContentWidths] = useState({});

  const activeIndex = useMemo(() => {
    const index = items.findIndex((item) => item.key === activeKey);
    return index >= 0 ? index : 0;
  }, [activeKey, items]);

  const layout = useMemo(() => {
    const measured = items.every((item) => (contentWidths[item.key] ?? 0) > 0);
    const widths = items.map((item) => contentWidths[item.key] ?? 0);
    const offset = widths.slice(0, activeIndex).reduce((sum, width) => sum + width, 0);
    const trackWidth = measured
      ? widths.reduce((sum, width) => sum + width, 0) + TRACK_PADDING * 2
      : 0;
    const overflows = measured && viewportWidth > 0 && trackWidth > viewportWidth + 1;

    return {
      measured,
      overflows,
      widths,
      offset,
      activeWidth: widths[activeIndex] ?? 0,
      trackWidth: measured ? trackWidth : undefined,
    };
  }, [activeIndex, contentWidths, items, viewportWidth]);

  useEffect(() => {
    if (layout.activeWidth <= 0) return;

    Animated.spring(translateX, {
      toValue: layout.offset,
      useNativeDriver: isNative,
      friction: 7,
      tension: 68,
    }).start();
  }, [layout.activeWidth, layout.offset, translateX]);

  useEffect(() => {
    if (!layout.measured || viewportWidth <= 0) return;
    if (!layout.overflows) {
      scrollRef.current?.scrollTo({ x: 0, animated: false });
      return;
    }

    const inner = Math.max(0, viewportWidth - TRACK_PADDING * 2);
    const pageMid = (layout.trackWidth ?? 0) / 2;
    let cursor = 0;
    let best = 0;
    let bestDistance = Infinity;
    layout.widths.forEach((width, index) => {
      let used = 0;
      for (let next = index; next < layout.widths.length; next += 1) {
        if (used + layout.widths[next] > inner) break;
        used += layout.widths[next];
      }
      const distance = Math.abs(cursor + used / 2 - pageMid);
      if (used > 0 && distance < bestDistance) {
        bestDistance = distance;
        best = cursor;
      }
      cursor += width;
    });

    const maxScroll = Math.max(0, (layout.trackWidth ?? 0) - viewportWidth);
    const selectedStart = TRACK_PADDING + layout.offset;
    const selectedEnd = selectedStart + layout.activeWidth;
    let scrollX = Math.min(maxScroll, Math.max(0, best));
    if (selectedStart < scrollX + 1 || selectedEnd > scrollX + viewportWidth - 1) {
      scrollX = Math.min(maxScroll, Math.max(0, selectedStart));
    }

    scrollRef.current?.scrollTo({ x: scrollX, animated: false });
  }, [
    layout.activeWidth,
    layout.measured,
    layout.offset,
    layout.overflows,
    layout.trackWidth,
    layout.widths,
    viewportWidth,
  ]);

  /**
   * @param {string} key
   * @param {number} textWidth
   */
  const recordLabelWidth = (key, textWidth) => {
    const nextWidth = Math.ceil(textWidth) + TAB_PADDING_X * 2 + 4;
    if (nextWidth <= TAB_PADDING_X * 2 || nextWidth > 320) return;
    setContentWidths((current) => {
      const previous = current[key] ?? 0;
      if (nextWidth <= previous) return current;
      return { ...current, [key]: nextWidth };
    });
  };

  return (
    <View className="mb-3 w-full" style={{ width: "100%", maxWidth: "100%" }}>
      <View pointerEvents="none" style={{ height: 0, overflow: "hidden" }}>
        {items.map((item) => (
          <Text
            key={item.key}
            className="text-sm font-semibold"
            numberOfLines={1}
            ellipsizeMode="clip"
            onLayout={(event) => {
              recordLabelWidth(item.key, event.nativeEvent.layout.width);
            }}
            onTextLayout={(event) => {
              const lineWidth = event.nativeEvent.lines.reduce(
                (max, line) => Math.max(max, line.width),
                0,
              );
              recordLabelWidth(item.key, lineWidth);
            }}
            style={{ position: "absolute", opacity: 0, ...FULL_LABEL_STYLE }}
          >
            {item.label}
          </Text>
        ))}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        className="hide-scrollbar"
        scrollEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => {
          const nextWidth = event.nativeEvent.layout.width;
          if (nextWidth > 0 && nextWidth !== viewportWidth) {
            setViewportWidth(nextWidth);
          }
        }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: layout.overflows ? "flex-start" : "center",
          minWidth: "100%",
        }}
        style={{
          width: "100%",
          alignSelf: "center",
          ...(Platform.OS === "web"
            ? { overflowX: "auto", overflowY: "hidden" }
            : null),
        }}
      >
        <View
          className="relative flex-row rounded-full border border-white/10 bg-surface"
          style={{
            padding: TRACK_PADDING,
            width: layout.trackWidth,
            flexShrink: 0,
          }}
        >
          {layout.measured && layout.activeWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: TRACK_PADDING,
                bottom: TRACK_PADDING,
                left: TRACK_PADDING,
                width: layout.activeWidth,
                borderRadius: 999,
                backgroundColor: "#F5B400",
                transform: [{ translateX }],
              }}
            />
          ) : null}

          {items.map((item, index) => {
            const isActive = item.key === activeKey;
            const width = layout.measured ? layout.widths[index] : undefined;

            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                onPress={() => onSelect(item.key)}
                style={{
                  width,
                  minWidth: contentWidths[item.key],
                  flexShrink: 0,
                  paddingHorizontal: TAB_PADDING_X,
                }}
                className="z-10 items-center justify-center py-2.5 active:opacity-80"
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="clip"
                  className={`text-sm font-semibold ${
                    isActive ? "text-black" : "text-muted"
                  }`}
                  style={FULL_LABEL_STYLE}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
