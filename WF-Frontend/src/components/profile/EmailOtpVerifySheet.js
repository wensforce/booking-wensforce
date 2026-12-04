import { Ionicons } from "@expo/vector-icons";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import Button from "../ui/button";
import Input from "../ui/input";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";

/**
 * Bottom sheet — enter email OTP after changing profile email.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.email
 * @param {string} props.otp
 * @param {(value: string) => void} props.onOtpChange
 * @param {string|null} [props.errorMessage]
 * @param {boolean} props.isConfirming
 * @param {boolean} props.isResending
 * @param {() => void} props.onConfirm
 * @param {() => void} props.onResend
 * @param {() => void} props.onCancel
 * @returns {import("react").ReactElement}
 */
export default function EmailOtpVerifySheet({
  visible,
  email,
  otp,
  onOtpChange,
  errorMessage = null,
  isConfirming,
  isResending,
  onConfirm,
  onResend,
  onCancel,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const busy = isConfirming || isResending;
  const canConfirm = otp.trim().length === 6 && !busy;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close OTP verification"
          onPress={() => {
            if (!busy) onCancel();
          }}
          className="absolute inset-0 bg-black/70"
        />

        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-end">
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
            <View className="mb-4 h-[72px] w-[72px] items-center justify-center rounded-full border border-primary/35 bg-primary/10">
              <Ionicons name="mail-outline" size={32} color="#F5B400" />
            </View>
            <Text className="text-center text-xl font-bold text-foreground">
              Verify new email
            </Text>
            <Text className="mt-2 text-center text-sm text-muted">
              Enter the 6-digit code sent to{"\n"}
              <Text className="font-semibold text-foreground">{email}</Text>
            </Text>
          </View>

          <View className="mt-6 gap-3">
            <Input
              value={otp}
              onChangeText={(text) =>
                onOtpChange(text.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="6-digit OTP"
              keyboardType="number-pad"
              maxLength={6}
              editable={!busy}
              autoFocus
              className={
                errorMessage ? "border-red-500/70" : ""
              }
            />

            {errorMessage ? (
              <View className="flex-row items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2">
                <Ionicons name="alert-circle" size={18} color="#EF4444" />
                <Text className="flex-1 text-sm leading-5 text-red-400">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={onResend}
              disabled={busy}
              className="self-end active:opacity-80"
            >
              <Text
                className={`text-xs font-semibold text-primary ${busy ? "opacity-50" : ""}`}
              >
                {isResending ? "Sending..." : "Resend OTP"}
              </Text>
            </Pressable>
          </View>

          <View className="mt-6 gap-3">
            <Button
              className="!rounded-2xl"
              disabled={!canConfirm}
              onPress={onConfirm}
            >
              {isConfirming ? "Saving..." : "Verify & save profile"}
            </Button>

            <Button
              variant="outline"
              className="!rounded-2xl"
              disabled={busy}
              onPress={onCancel}
            >
              Cancel
            </Button>
          </View>
        </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}
