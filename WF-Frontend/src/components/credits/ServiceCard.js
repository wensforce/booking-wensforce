import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.title
 * @param {string} props.subtitle
 * @param {() => void} [props.onPress]
 * @returns {import("react").ReactElement}
 */
export default function ServiceCard({ icon, title, subtitle, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[132px] rounded-2xl border border-white/10 bg-surface p-5 active:opacity-90"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-background">
        <Ionicons name={icon} size={22} color="#F5B400" />
      </View>

      <Text className="mt-4 text-lg font-bold text-foreground">{title}</Text>
      <Text className="mt-1 text-sm text-muted">{subtitle}</Text>
    </Pressable>
  );
}
