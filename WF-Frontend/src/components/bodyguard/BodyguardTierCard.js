import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.title
 * @param {string} props.description
 * @param {string[]} props.tags
 * @param {() => void} [props.onPress]
 * @returns {import("react").ReactElement}
 */
export default function BodyguardTierCard({
  icon,
  title,
  description,
  tags,
  onPress,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="overflow-hidden rounded-2xl border border-white/10 bg-surface active:opacity-90"
    >
      <View className="flex-row">
        <View className="w-1 bg-primary" />

        <View className="flex-1 p-5">
          <View className="flex-row items-start justify-between">
            <View className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-background">
              <Ionicons name={icon} size={22} color="#F5B400" />
            </View>

            <Ionicons name="arrow-forward" size={20} color="#F5B400" />
          </View>

          <Text className="mt-4 text-xl font-bold text-foreground">{title}</Text>
          <Text className="mt-2 text-sm leading-5 text-muted">{description}</Text>

          <View className="mt-4 flex-row flex-wrap gap-2">
            {tags.map((tag) => (
              <View
                key={tag}
                className="rounded-full border border-primary/30 bg-background px-3 py-1"
              >
                <Text className="text-xs font-semibold text-primary">{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Pressable>
  );
}
