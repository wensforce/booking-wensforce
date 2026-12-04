import { Ionicons } from "@expo/vector-icons";
import {
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOpenSignIn } from "../../lib/authReturn";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";

/**
 * Bottom sheet / centered modal prompting sign-in before a gated action.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {() => void} props.onClose
 * @param {string} [props.title="Sign in required"]
 * @param {string} [props.message]
 * @param {string} [props.actionLabel="Sign in"]
 * @returns {import("react").ReactElement}
 */
export default function LoginRequiredSheet({
  visible,
  onClose,
  title = "Sign in required",
  message = "Sign in to your WENS FORCE account to continue.",
  actionLabel = "Sign in",
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const openSignIn = useOpenSignIn();

  const handleSignIn = () => {
    onClose();
    openSignIn();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-end bg-transparent">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          className="absolute inset-0 bg-black/45"
        />

        <View
          className={`w-full bg-white px-6 pt-6 ${
            isWeb
              ? "mb-6 rounded-3xl border border-neutral-200"
              : "rounded-t-3xl border-t border-neutral-200"
          }`}
          style={{
            maxWidth: isWeb ? WEB_MAX_CONTENT_WIDTH : undefined,
            paddingBottom: Math.max(insets.bottom, isWeb ? 20 : 24),
            shadowColor: "#0B0B0B",
            shadowOpacity: 0.08,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: -4 },
            elevation: 8,
          }}
        >
          <View className="items-center">
            <View className="mb-5 h-[72px] w-[72px] items-center justify-center rounded-full border border-[#F5B400]/40 bg-[#F5B400]/10">
              <Ionicons name="lock-closed-outline" size={32} color="#F5B400" />
            </View>

            <Text className="text-center text-2xl font-bold text-neutral-900">
              {title}
            </Text>
            <Text className="mt-3 text-center text-sm leading-5 text-neutral-500">
              {message}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={handleSignIn}
            className="mt-8 flex-row items-center justify-center gap-2 rounded-2xl bg-[#F5B400] py-4 active:opacity-90"
          >
            <Ionicons name="log-in-outline" size={20} color="#0B0B0B" />
            <Text className="text-base font-bold text-neutral-900">
              {actionLabel}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            className="mt-3 items-center justify-center rounded-2xl border border-neutral-200 bg-white py-4 active:opacity-80"
          >
            <Text className="text-base font-semibold text-neutral-700">
              Not now
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
