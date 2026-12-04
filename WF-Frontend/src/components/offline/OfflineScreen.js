import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOnline } from "../../hooks/useOnline";
import { themeColors } from "../../lib/theme";

/**
 * Full-screen "no internet" state. Retry re-reads connectivity; the root
 * redirect sends the user back once the client is online again.
 *
 * @returns {import("react").ReactElement}
 */
export default function OfflineScreen() {
  const insets = useSafeAreaInsets();
  const { checking, refresh } = useOnline();
  const [stillOffline, setStillOffline] = useState(false);

  async function onRetry() {
    setStillOffline(false);
    const online = await refresh();
    if (!online) setStillOffline(true);
  }

  return (
    <View
      className="flex-1 items-center justify-center bg-white px-8"
      style={{
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        backgroundColor: themeColors.background,
      }}
    >
      <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-50">
        <Ionicons name="cloud-offline-outline" size={32} color={themeColors.primary} />
      </View>
      <Text className="mt-5 text-center text-xl font-bold text-neutral-900">
        No internet connection
      </Text>
      <Text className="mt-2 max-w-sm text-center text-sm leading-5 text-neutral-500">
        You are offline. Check your connection, then try again.
      </Text>
      {stillOffline ? (
        <Text className="mt-3 text-center text-sm text-neutral-600">
          Still no connection.
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try again"
        disabled={checking}
        onPress={onRetry}
        className="mt-6 min-w-[160px] items-center justify-center rounded-xl bg-primary px-6 py-3.5 active:opacity-90"
      >
        {checking ? (
          <ActivityIndicator color="#171717" />
        ) : (
          <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
        )}
      </Pressable>
    </View>
  );
}
