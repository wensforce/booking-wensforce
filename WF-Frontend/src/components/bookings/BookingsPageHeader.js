import { Text, View } from "react-native";

/**
 * @param {object} props
 * @param {boolean} [props.compact=false]
 * @param {boolean} [props.isAdmin=false]
 * @returns {import("react").ReactElement}
 */
export default function BookingsPageHeader({ compact = false, isAdmin = false }) {
  return (
    <View className={compact ? "gap-1" : "gap-1.5"}>
      <Text
        className={`font-bold text-neutral-900 ${compact ? "text-xl" : "text-2xl"}`}
      >
        {isAdmin ? "All Bookings" : "Your Bookings"}
      </Text>
      <Text className="text-sm text-neutral-400">
        {isAdmin
          ? "Search every reservation by booking id, invoice number, or row id."
          : "Track your services and manage every reservation."}
      </Text>
    </View>
  );
}
