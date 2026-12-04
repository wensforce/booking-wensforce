import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";

/**
 * @param {object} props
 * @param {string} props.cityLabel
 * @param {"wide"|"compact"} [props.variant="compact"]
 * @returns {import("react").ReactElement}
 */
export default function HomeLocationChip({ cityLabel, variant = "compact" }) {
  if (variant === "wide") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Location: ${cityLabel}`}
        className="flex-row items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-3 active:opacity-80"
      >
        <Ionicons name="location-outline" size={18} color="#525252" />
        <Text className="text-sm font-semibold text-neutral-800">{cityLabel}</Text>
        <Ionicons name="chevron-down" size={16} color="#737373" />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Location: ${cityLabel}`}
      className="flex-row items-center gap-1 rounded-full border border-black/10 bg-neutral-50 px-2 py-1 active:opacity-80"
    >
      <Ionicons name="location-outline" size={13} color="#525252" />
      <Text
        className="max-w-[88px] text-xs font-semibold text-neutral-800"
        numberOfLines={1}
      >
        {cityLabel}
      </Text>
      <Ionicons name="chevron-down" size={12} color="#737373" />
    </Pressable>
  );
}
