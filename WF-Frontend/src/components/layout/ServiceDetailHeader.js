import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

/**
 * Header for service detail screens — back, brand title, notifications.
 *
 * @returns {import("react").ReactElement}
 */
export default function ServiceDetailHeader() {
  const router = useRouter();

  return (
    <View className="flex-row items-center border-b border-white/10 px-4 py-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={() => router.back()}
        className="h-11 w-11 items-center justify-center active:opacity-80"
      >
        <Ionicons name="chevron-back" size={24} color="#F5B400" />
      </Pressable>

      <Text className="flex-1 text-center text-sm font-bold tracking-[0.16em] text-primary">
        WENSFORCE
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        className="relative h-11 w-11 items-center justify-center active:opacity-80"
      >
        <Ionicons name="notifications-outline" size={22} color="#F5B400" />
      </Pressable>
    </View>
  );
}
