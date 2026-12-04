import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";

/**
 * Final carousel slide — load more profiles (same card shell as listing cards).
 *
 * @param {object} props
 * @param {number} props.loadMoreCredit
 * @param {boolean} props.isLoadingMore
 * @param {boolean} props.insufficientCredits
 * @param {() => void} props.onPress
 * @param {boolean} [props.compact=true]
 * @returns {import("react").ReactElement}
 */
export default function BodyguardLoadMoreCarouselCard({
  loadMoreCredit,
  isLoadingMore,
  insufficientCredits,
  onPress,
  compact = true,
}) {
  const alreadyUnlocked = loadMoreCredit <= 0;
  const creditLabel = alreadyUnlocked
    ? null
    : loadMoreCredit === 1
      ? "1 Credit"
      : `${loadMoreCredit} Credits`;

  return (
    <View className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-primary bg-surface">
        <View className="min-h-0 flex-1">
          <View className="relative min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#111111]">
            <View className="absolute inset-0 bg-primary/5" />
            <View className="items-center gap-3 px-6">
              <Pressable
                onPress={onPress}
                disabled={isLoadingMore}
                accessibilityRole="button"
                className={`h-16 w-16 items-center justify-center rounded-full border border-primary/40 bg-primary/10 ${isLoadingMore ? "opacity-70" : "active:opacity-80"
                  }`}
              >
                {isLoadingMore ? (
                  <BubbleBufferLoader />
                ) : (
                  <Ionicons
                    name="add-circle-outline"
                    size={36}
                    color="#F5B400"
                  />
                )}
              </Pressable>
              <Pressable onPress={onPress} accessibilityRole="button" disabled={isLoadingMore} >
                <Text className="text-center text-sm font-bold tracking-[0.15em] text-primary">Load more</Text>
              </Pressable>
              <Text className="text-center text-sm text-muted">
                {isLoadingMore
                  ? "Fetching up to 3 more profiles…"
                  : compact
                    ? "Swipe here for additional bodyguards in this list."
                    : "Load the next set of bodyguards in this list."}
              </Text>
            </View>
          </View>

          <View className="gap-2 p-3">
            <Text className="text-sm font-bold text-foreground">More profiles</Text>
            <Text className="text-xs text-muted">
              {alreadyUnlocked ? (
                "These profiles are already unlocked."
              ) : (
                <>
                  Load up to 3 more profiles for{" "}
                  <Text className="font-semibold text-primary">{creditLabel}</Text>.
                </>
              )}
            </Text>

            <Pressable
              accessibilityRole="button"
              disabled={isLoadingMore}
              onPress={onPress}
              className={`mt-1 flex-row items-center justify-center gap-2 rounded-lg py-3 active:opacity-90 ${insufficientCredits ? "bg-white/20" : "bg-primary"
                } ${isLoadingMore ? "opacity-70" : ""}`}
            >
              {isLoadingMore ? (
                <BubbleBufferLoader />
              ) : (
                <Ionicons
                  name="wallet-outline"
                  size={16}
                  color={insufficientCredits ? "#9CA3AF" : "#000000"}
                />
              )}
              <Text
                className={`text-xs font-bold ${insufficientCredits ? "text-muted" : "text-black"
                  }`}
              >
                {isLoadingMore
                  ? "Please wait…"
                  : insufficientCredits
                    ? "Insufficient credits"
                    : alreadyUnlocked
                      ? "Load more"
                      : `Load more (${creditLabel})`}
              </Text>
            </Pressable>
          </View>
        </View>
    </View>
  );
}
