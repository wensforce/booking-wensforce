import { Ionicons } from "@expo/vector-icons";
import {
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";

/**
 * @param {number} count
 * @returns {string}
 */
function formatCreditCountLabel(count) {
  const amount = Number(count) || 0;
  if (amount === 1) return "1 credit";
  return `${amount} credits`;
}

/**  
 */
export default function PurchaseCreditsConfirmSheet({
  visible,
  creditCount,
  totalPriceLabel,
  isConfirming,
  onConfirm,
  onCancel,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const creditsLabel = formatCreditCountLabel(creditCount);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={() => {
        if (!isConfirming) onCancel();
      }}
    >
      <View className="flex-1 items-center justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close confirmation"
          onPress={() => {
            if (!isConfirming) onCancel();
          }}
          className="absolute inset-0 bg-black/70"
        />

        <View
          className={`w-full bg-background px-6 pt-6 ${
            isWeb
              ? "mb-6 rounded-3xl border border-white/10"
              : "rounded-t-3xl border-t border-white/10"
          }`}
          style={{
            maxWidth: isWeb ? WEB_MAX_CONTENT_WIDTH : undefined,
            paddingBottom: Math.max(insets.bottom, isWeb ? 20 : 24),
          }}
        >
          <View className="items-center">
            <View
              className="mb-5 h-[72px] w-[72px] items-center justify-center rounded-full border border-primary/35 bg-primary/10"
              style={
                Platform.OS === "ios"
                  ? {
                      shadowColor: "#F5B400",
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.45,
                      shadowRadius: 14,
                    }
                  : undefined
              }
            >
              <Ionicons name="wallet-outline" size={32} color="#F5B400" />
            </View>

            <Text className="text-center text-2xl font-bold text-foreground">
              Buy credits?
            </Text>
            <Text className="mt-3 text-center text-sm leading-5 text-muted">
              Are you sure you want to buy {creditsLabel} for {totalPriceLabel}?
            </Text>
          </View>

          <View className="mt-8 gap-3 rounded-2xl border border-white/10 bg-surface px-5 py-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-base text-muted">Credits</Text>
              <Text className="text-base font-bold text-foreground">{creditsLabel}</Text>
            </View>
            <View className="h-px bg-white/10" />
            <View className="flex-row items-center justify-between">
              <Text className="text-base text-muted">Total payable</Text>
              <Text className="text-lg font-bold text-primary">{totalPriceLabel}</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={isConfirming}
            onPress={onConfirm}
            className={`mt-6 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-4 active:opacity-90 ${
              isConfirming ? "opacity-80" : ""
            }`}
          >
            {isConfirming ? (
              <BubbleBufferLoader />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={20} color="#000000" />
            )}
            <Text className="text-base font-bold text-black">
              {isConfirming ? "Processing..." : "Proceed to Pay"}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={isConfirming}
            onPress={onCancel}
            className="mt-3 items-center justify-center rounded-2xl border border-white/15 py-4 active:opacity-80"
          >
            <Text className="text-base font-semibold text-foreground">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
