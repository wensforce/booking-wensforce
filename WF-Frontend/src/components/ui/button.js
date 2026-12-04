import { Pressable, Text } from "react-native";

/** @type {Record<string, { container: string; text: string }>} */
const variantStyles = {
  primary: {
    container: "bg-primary active:opacity-90",
    text: "text-black",
  },
  outline: {
    container: "border border-primary bg-transparent active:opacity-80",
    text: "text-primary",
  },
};

/**
 * Pill-shaped action button with primary and outline variants.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children - Button label.
 * @param {"primary"|"outline"} [props.variant="primary"] - Visual style variant.
 * @param {() => void} [props.onPress] - Press handler.
 * @param {string} [props.className=""] - Additional NativeWind classes (e.g. `!rounded-2xl`).
 * @param {boolean} [props.disabled=false] - Disables interaction and lowers opacity.
 * @returns {import("react").ReactElement}
 */
export default function Button({
  children,
  variant = "primary",
  onPress,
  className = "",
  disabled = false,
  ...props
}) {
  const styles = variantStyles[variant] ?? variantStyles.primary;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      className={`w-full items-center justify-center rounded-full px-6 py-4 ${styles.container} ${
        disabled ? "opacity-50" : ""
      } ${className}`}
      {...props}
    >
      <Text className={`text-base font-bold ${styles.text}`}>{children}</Text>
    </Pressable>
  );
}
