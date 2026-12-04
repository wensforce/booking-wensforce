import { TextInput } from "react-native";

/**
 * Themed text input with rounded surface styling.
 *
 * Accepts all standard React Native `TextInput` props.
 *
 * @param {object} props
 * @param {string} [props.className=""] - Additional NativeWind classes.
 * @returns {import("react").ReactElement}
 */
export default function Input({ className = "", ...props }) {
  return (
    <TextInput
      placeholderTextColor="#9CA3AF"
      className={`rounded-2xl border border-white/10 bg-surface px-4 py-4 text-base text-foreground ${className}`}
      {...props}
    />
  );
}
