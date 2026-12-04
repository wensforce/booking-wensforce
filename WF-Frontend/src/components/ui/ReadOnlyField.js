import { Text, View } from "react-native";

/**
 * Read-only field styled like Input for auto-detected location values.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {string} [props.placeholder="Detecting..."]
 * @returns {import("react").ReactElement}
 */
export default function ReadOnlyField({
  label,
  value,
  placeholder = "Detecting...",
}) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <View className="rounded-2xl border border-white/10 bg-surface px-4 py-4">
        <Text
          className={`text-base ${value ? "text-foreground" : "text-muted"}`}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
      </View>
    </View>
  );
}
