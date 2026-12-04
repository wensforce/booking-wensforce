import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.title
 * @param {string} props.date
 * @param {string} [props.time=""]
 * @param {string} [props.timestamp=""]
 * @param {string} props.amount
 * @param {"credit"|"debit"} props.type
 * @returns {import("react").ReactElement}
 */
export default function CreditHistoryItem({
  icon,
  title,
  date,
  time = "",
  timestamp = "",
  amount,
  type,
}) {
  const amountColor = type === "credit" ? "#16A34A" : "#E11D48";
  const stamp =
    timestamp || (time ? `${date} · ${time} IST` : date);

  return (
    <View className="flex-row items-center gap-3 py-3.5">
      <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-50">
        <Ionicons name={icon} size={18} color="#D4A017" />
      </View>

      <View className="min-w-0 flex-1">
        <Text className="text-[15px] font-semibold text-neutral-900" numberOfLines={1}>
          {title}
        </Text>
        <Text className="mt-0.5 text-xs text-neutral-400">{stamp}</Text>
      </View>

      <Text
        className="shrink-0 text-right text-sm font-semibold"
        style={{ color: amountColor }}
        numberOfLines={1}
      >
        {amount}
      </Text>
    </View>
  );
}
