import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";

/**
 * Compact service tile — icon and label only (no card background).
 *
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.title
 * @param {number} [props.width] - Fixed tile width (optional; omit when parent uses flex)
 * @param {boolean} [props.compact=false] - Tighter padding when four tiles share one row
 * @param {() => void} [props.onPress]
 * @returns {import("react").ReactElement}
 */
export default function ServiceSquareCard({
  icon,
  title,
  width,
  compact = false,
  onPress,
}) {
  const iconSize = compact ? 22 : 26;
  const minHeight = compact ? 68 : 80;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={!onPress}
      style={width != null ? { width, minHeight } : { minHeight }}
      className={`w-full items-center justify-center rounded-xl px-1 active:opacity-80 ${
        compact ? "gap-1 py-2" : "gap-2 py-3"
      }`}
    >
      <Ionicons name={icon} size={iconSize} color="#F5B400" />
      <Text
        className={`text-center font-semibold leading-tight text-foreground ${
          compact ? "text-[11px]" : "text-xs"
        }`}
        numberOfLines={2}
      >
        {title}
      </Text>
    </Pressable>
  );
}
