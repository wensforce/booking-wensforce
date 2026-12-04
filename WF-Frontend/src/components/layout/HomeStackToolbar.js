import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

/**
 * Lightweight toolbar for home-stack sub-screens (below AppHeader).
 *
 * @param {object} props
 * @param {string} props.title
 * @param {import("react").ReactNode} [props.trailing]
 * @returns {import("react").ReactElement}
 */
export default function HomeStackToolbar({ title, trailing = null }) {
  const router = useRouter();

  return (
    <View className="flex-row items-center gap-2 pb-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={() => router.back()}
        className="h-10 w-10 items-center justify-center active:opacity-80"
      >
        <Ionicons name="chevron-back" size={22} color="#F5B400" />
      </Pressable>

      <Text className="flex-1 text-lg font-bold text-foreground">{title}</Text>

      {trailing}
    </View>
  );
}
