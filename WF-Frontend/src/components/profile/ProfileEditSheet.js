import { Ionicons } from "@expo/vector-icons";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";
import Input from "../ui/input";
import ProfilePhotoEditor from "./ProfilePhotoEditor";

const compactInputClass = "!rounded-xl !px-3 !py-2.5 !text-sm";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {import("react").ReactNode} props.children
 * @param {import("react").ReactNode} [props.action]
 */
function EditField({ label, children, action = null }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <Text className="text-[10px] font-semibold tracking-wider text-muted">
          {label}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/**
 * Bottom sheet for editing client profile (compact, no scroll).
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {boolean} props.hasChanges
 * @param {string} props.formattedPhone
 * @param {string} props.profilePhotoUrl
 * @param {string} props.firstName
 * @param {(value: string) => void} props.onFirstNameChange
 * @param {string} props.lastName
 * @param {(value: string) => void} props.onLastNameChange
 * @param {string} props.email
 * @param {(value: string) => void} props.onEmailChange
 * @param {boolean} props.emailChanged
 * @param {string|null} props.emailOtpSentFor
 * @param {string} props.normalizedEmail
 * @param {boolean} props.isSaving
 * @param {boolean} props.isSendingOtp
 * @param {boolean} props.isUploadingPhoto
 * @param {() => void} [props.onPhotoPreview]
 * @param {() => void} props.onTakePhoto
 * @param {() => void} props.onUploadPhoto
 * @param {() => void} props.onSendEmailOtp
 * @param {() => void} props.onSave
 * @param {() => void} props.onClose
 * @returns {import("react").ReactElement}
 */
export default function ProfileEditSheet({
  visible,
  hasChanges,
  formattedPhone,
  profilePhotoUrl,
  firstName,
  onFirstNameChange,
  lastName,
  onLastNameChange,
  email,
  onEmailChange,
  emailChanged,
  emailOtpSentFor,
  normalizedEmail,
  isSaving,
  isSendingOtp,
  isUploadingPhoto,
  onPhotoPreview,
  onTakePhoto,
  onUploadPhoto,
  onSendEmailOtp,
  onSave,
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const busy = isSaving || isSendingOtp || isUploadingPhoto;

  const saveLabel = isSaving
    ? "Saving..."
    : emailChanged
      ? "Save & verify"
      : "Save";

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <View className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close edit profile"
          onPress={() => {
            if (!busy) onClose();
          }}
          className="absolute inset-0 bg-black/75"
        />

        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-end">
          <View
            className={`w-full bg-background ${
              isWeb
                ? "mb-6 rounded-3xl border border-white/10"
                : "rounded-t-3xl border-t border-primary/30"
            }`}
            style={{
              maxWidth: isWeb ? WEB_MAX_CONTENT_WIDTH : undefined,
              alignSelf: "center",
              paddingBottom: Math.max(insets.bottom, isWeb ? 16 : 12),
            }}
          >
            <View className="flex-row items-center justify-between border-b border-white/10 px-4 py-3">
              <Text className="text-base font-bold text-foreground">
                Edit profile
              </Text>

              <View className="flex-row items-center gap-2">
                {hasChanges ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onClose}
                      disabled={busy}
                      className="rounded-full border border-white/15 px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="text-xs font-semibold text-muted">
                        Cancel
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onSave}
                      disabled={busy}
                      className={`rounded-full bg-primary px-3 py-1.5 active:opacity-90 ${
                        busy ? "opacity-60" : ""
                      }`}
                    >
                      <Text className="text-xs font-bold text-black">
                        {saveLabel}
                      </Text>
                    </Pressable>
                  </>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={() => {
                    if (!busy) onClose();
                  }}
                  disabled={busy}
                  className="h-8 w-8 items-center justify-center rounded-full border border-white/10 active:opacity-80"
                >
                  <Ionicons name="close" size={18} color="#9CA3AF" />
                </Pressable>
              </View>
            </View>

            <View className="gap-3 px-4 py-3">
              <ProfilePhotoEditor
                photoUri={profilePhotoUrl}
                isUploading={isUploadingPhoto}
                disabled={busy}
                onPhotoPreview={onPhotoPreview}
                onTakePhoto={onTakePhoto}
                onUploadPhoto={onUploadPhoto}
              />

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <EditField label="FIRST NAME">
                    <Input
                      value={firstName}
                      onChangeText={onFirstNameChange}
                      placeholder="First name"
                      editable={!busy}
                      className={compactInputClass}
                    />
                  </EditField>
                </View>
                <View className="flex-1">
                  <EditField label="LAST NAME">
                    <Input
                      value={lastName}
                      onChangeText={onLastNameChange}
                      placeholder="Last name"
                      editable={!busy}
                      className={compactInputClass}
                    />
                  </EditField>
                </View>
              </View>

              <EditField label="PHONE">
                <Text className="rounded-xl border border-white/10 bg-background/80 px-3 py-2.5 text-sm text-muted">
                  {formattedPhone || "Not set"}
                </Text>
              </EditField>

              <EditField
                label="EMAIL"
                action={
                  emailChanged ? (
                    <Pressable
                      onPress={onSendEmailOtp}
                      disabled={busy}
                      className="active:opacity-80"
                    >
                      <Text className="text-[10px] font-semibold text-primary">
                        {isSendingOtp ? "Sending…" : "Send OTP"}
                      </Text>
                    </Pressable>
                  ) : null
                }
              >
                <Input
                  value={email}
                  onChangeText={onEmailChange}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!busy}
                  className={compactInputClass}
                />
                {emailChanged && emailOtpSentFor === normalizedEmail ? (
                  <Text className="text-[10px] font-medium text-primary">
                    OTP sent — save to verify
                  </Text>
                ) : null}
              </EditField>
            </View>
          </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}
