import { Text, View } from "react-native";
import { formatStatusLabel, getStatusChipColors } from "../../lib/bookingDisplay";

/**
 * @param {object} props
 * @param {string} [props.status]
 * @param {"booking"|"payment"} [props.kind="booking"]
 * @returns {import("react").ReactElement}
 */
export default function BookingStatusChip({ status, kind = "booking" }) {
  const colors = getStatusChipColors(status, kind);

  return (
    <View
      className="flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1"
      style={{ backgroundColor: colors.backgroundColor }}
    >
      <View
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: colors.color }}
      />
      <Text
        className="text-[11px] font-semibold"
        style={{ color: colors.color }}
      >
        {formatStatusLabel(status)}
      </Text>
    </View>
  );
}
