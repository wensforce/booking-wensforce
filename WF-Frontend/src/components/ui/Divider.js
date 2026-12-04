import { Text, View } from "react-native";

/**
 * Horizontal divider with a centered label, typically used between auth options.
 *
 * @param {object} props
 * @param {string} [props.label="OR"] - Text shown between the divider lines.
 * @returns {import("react").ReactElement}
 */
export default function Divider({ label = "OR" }) {
  return (
    <View className="flex-row items-center gap-4 py-2">
      <View className="h-px flex-1 bg-white/10" />
      <Text className="text-sm text-muted">{label}</Text>
      <View className="h-px flex-1 bg-white/10" />
    </View>
  );
}
