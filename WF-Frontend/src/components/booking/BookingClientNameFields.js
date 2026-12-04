import { Text, TextInput, View } from "react-native";
import { HOME_SHELL_BACKGROUND } from "../layout/ScreenContainer";
import { themeColors } from "../../lib/theme";

const FIELD_BORDER = "rgba(0, 0, 0, 0.08)";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {string} props.placeholder
 * @returns {import("react").ReactElement}
 */
function NameInput({ label, value, onChangeText, placeholder }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">
        {label} <Text className="text-red-500">*</Text>
      </Text>
      <View
        className="flex-row items-center rounded-xl border px-3 py-3"
        style={{ borderColor: FIELD_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={themeColors.muted}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="next"
          className="min-h-[22px] flex-1 text-sm text-foreground"
        />
      </View>
    </View>
  );
}

/**
 * Required client name fields shared by the booking screens.
 *
 * @param {object} props
 * @param {string} props.firstName
 * @param {string} props.lastName
 * @param {(value: string) => void} props.onChangeFirstName
 * @param {(value: string) => void} props.onChangeLastName
 * @returns {import("react").ReactElement}
 */
export default function BookingClientNameFields({
  firstName,
  lastName,
  onChangeFirstName,
  onChangeLastName,
}) {
  return (
    <View className="gap-3">
      <NameInput
        label="First name"
        value={firstName}
        onChangeText={onChangeFirstName}
        placeholder="First name"
      />
      <NameInput
        label="Last name"
        value={lastName}
        onChangeText={onChangeLastName}
        placeholder="Last name"
      />
    </View>
  );
}
