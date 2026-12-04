import { AntDesign } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";

/**
 * Secondary sign-in button styled for Google OAuth.
 *
 * @param {object} props
 * @param {() => void} [props.onPress] - Called when the user taps the button.
 * @param {string} [props.className=""] - Additional NativeWind classes.
 * @returns {import("react").ReactElement}
 */
export default function GoogleButton({ onPress, className = "" }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`w-full flex-row items-center justify-center gap-3 rounded-2xl border border-white/10 bg-surface py-4 active:opacity-80 ${className}`}
    >
      <AntDesign name="google" size={20} />
      <Text className="text-base font-semibold text-foreground">Continue with Google</Text>
    </Pressable>
  );
}
