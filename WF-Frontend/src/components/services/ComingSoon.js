import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

/**
 * Shown when a service has no categories from the catalog.
 *
 * @param {object} [props]
 * @param {string} [props.title]
 * @param {string} [props.message]
 * @returns {import("react").ReactElement}
 */
export default function ComingSoon({
  title = "Coming soon",
  
}) {
  return (
    <View className="items-center justify-center px-6 py-12">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-amber-50">
        <Ionicons name="time-outline" size={28} color="#F5B400" />
      </View>
      <Text className="mt-4 text-center text-xl font-bold text-neutral-900">{title}</Text>
      
    </View>
  );
}
