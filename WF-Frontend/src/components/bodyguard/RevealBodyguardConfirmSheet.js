import { Ionicons } from "@expo/vector-icons";
import {
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";

/**
 * @param {number} cost
 * @returns {string}
 */
function formatCreditCostLabel(cost) {
  const amount = Number(cost) || 0;
  if (amount === 1) return "1 Credit";
  return `${amount} Credits`;
}

/**
 * @param {number|null|undefined} hours
 * @returns {string|null}
 */
export function unlockDurationMessage(hours) {
  const amount = Number(hours);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = amount === 1 ? "hour" : "hours";
  return `This unlock stays for ${amount} ${unit}.`;
}

/**
 * @param {number} cost
 * @returns {string}
 */
function formatRevealButtonLabel(cost) {
  const amount = Number(cost) || 0;
  if (amount === 1) return "Reveal for 1 Credit";
  if (amount === 0) return "Reveal Profile";
  return `Reveal for ${amount} Credits`;
}

/**
 * Bottom sheet — confirm spending credits to unlock a bodyguard profile.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {number} props.creditCost
 * @param {number|null} props.creditsBalance
 * @param {boolean} props.isConfirming
 * @param {"reveal"|"loadMore"} [props.variant]
 * @param {number|null} [props.unlockExpiryHours]
 * @param {() => void} props.onConfirm
 * @param {() => void} props.onCancel
 * @returns {import("react").ReactElement}
 */
export default function RevealBodyguardConfirmSheet({
  visible,
  creditCost,
  creditsBalance,
  isConfirming,
  variant = "reveal",
  unlockExpiryHours = null,
  onConfirm,
  onCancel,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const isLoadMore = variant === "loadMore";
  const costLabel = formatCreditCostLabel(creditCost);
  const confirmLabel = isLoadMore
    ? creditCost === 1
      ? "Load for 1 Credit"
      : creditCost === 0
        ? "Load more profiles"
        : `Load for ${creditCost} Credits`
    : formatRevealButtonLabel(creditCost);
  const balanceLabel =
    creditsBalance === null ? "—" : formatCreditCostLabel(creditsBalance);

  const spendLine = isLoadMore
    ? creditCost === 1
      ? "Spend 1 credit to see up to 3 more locked profiles."
      : creditCost === 0
        ? "Load up to 3 more locked profiles at no credit cost."
        : `Spend ${creditCost} credits to see up to 3 more locked profiles.`
    : creditCost === 1
      ? "Spend 1 credit to unlock this full profile."
      : creditCost === 0
        ? "Unlock this full profile at no credit cost."
        : `Spend ${creditCost} credits to unlock this full profile.`;

  const durationLine = isLoadMore ? null : unlockDurationMessage(unlockExpiryHours);
  const title = isLoadMore ? "Load more profiles?" : "Reveal This Profile?";
  const lockedBadge = isLoadMore ? "MORE PROFILES" : "PROFILE LOCKED";
  const headerIcon = isLoadMore ? "layers-outline" : "lock-closed";
  const bodyIcon = isLoadMore ? "people-outline" : "eye-off-outline";
  const confirmingLabel = isLoadMore ? "Loading..." : "Revealing...";
  const confirmIcon = isLoadMore ? "add-circle-outline" : "lock-open-outline";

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
              <Ionicons name={headerIcon} size={32} color="#F5B400" />
            </View>

            <Text className="text-center text-2xl font-bold text-foreground">
              {title}
            </Text>
            <Text className="mt-3 text-center text-sm leading-5 text-muted">
              {spendLine} Contact details are never shared.
              {durationLine ? ` ${durationLine}` : ""}
            </Text>
          </View>

          <View className="mt-8 items-center justify-center rounded-2xl border border-white/10 bg-surface py-10">
            <Ionicons name={bodyIcon} size={40} color="#9CA3AF" />
            <Text className="mt-4 text-xs font-bold tracking-[0.25em] text-muted">
              {lockedBadge}
            </Text>
          </View>

          <View className="mt-4 flex-row items-center justify-between rounded-2xl border border-white/10 bg-surface px-5 py-4">
            <Text className="text-base font-medium text-foreground">Your balance</Text>
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
                <Ionicons name="wallet-outline" size={16} color="#000000" />
              </View>
              <Text className="text-base font-bold text-foreground">{balanceLabel}</Text>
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
              <Ionicons name={confirmIcon} size={20} color="#000000" />
            )}
            <Text className="text-base font-bold text-black">
              {isConfirming ? confirmingLabel : confirmLabel}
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
