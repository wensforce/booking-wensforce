import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { useOpenSignIn } from "../../lib/authReturn";

/**
 * Inline prompt for features that require a signed-in client (history, purchases, etc.).
 *
 * @param {object} props
 * @param {string} [props.title="Sign in required"]
 * @param {string} [props.message]
 * @param {string} [props.actionLabel="Sign in"]
 * @param {boolean} [props.compact=false]
 * @param {string} [props.className=""]
 * @returns {import("react").ReactElement}
 */
export default function LoginRequiredPrompt({
  title = "Sign in required",
  message = "Sign in to your WENS FORCE account to use this feature.",
  actionLabel = "Sign in",
  compact = false,
  className = "",
}) {
  const openSignIn = useOpenSignIn();

  return (
    <View
      className={`items-center ${compact ? "py-6" : "py-10"} ${className}`}
    >
      <View
        className={`items-center justify-center rounded-full border border-[#F5B400]/40 bg-[#F5B400]/10 ${
          compact ? "h-11 w-11" : "h-14 w-14"
        }`}
      >
        <Ionicons
          name="lock-closed-outline"
          size={compact ? 20 : 24}
          color="#F5B400"
        />
      </View>

      <Text
        className={`mt-4 text-center font-bold text-neutral-900 ${
          compact ? "text-base" : "text-lg"
        }`}
      >
        {title}
      </Text>

      <Text
        className={`mt-2 max-w-sm text-center text-neutral-400 ${
          compact ? "px-2 text-sm" : "px-6 text-sm leading-5"
        }`}
      >
        {message}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        onPress={openSignIn}
        className={`mt-5 flex-row items-center justify-center gap-2 rounded-2xl bg-[#F5B400] active:opacity-85 ${
          compact ? "px-5 py-3" : "px-6 py-3.5"
        }`}
      >
        <Ionicons name="log-in-outline" size={18} color="#0B0B0B" />
        <Text className="text-base font-semibold text-neutral-900">
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}
