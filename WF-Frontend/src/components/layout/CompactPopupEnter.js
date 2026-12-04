import { View } from "react-native";

/**
 * Previously a scale/dim "pop-up" enter animation. Now a plain pass-through so
 * screens use the standard stack transition only.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
export default function CompactPopupEnter({ children }) {
  return <View className="min-h-0 flex-1">{children}</View>;
}
