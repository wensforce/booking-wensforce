import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, Text, View } from "react-native";
import Button from "../ui/button";

/**
 * Confirms that the client wants support before opening WhatsApp.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {() => void} props.onClose
 * @param {() => void} props.onConfirm
 * @returns {import("react").ReactElement}
 */
export default function HelpAssistancePrompt({ visible, onClose, onConfirm }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-6">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close help"
          onPress={onClose}
          className="absolute inset-0 bg-black/60"
        />

        <View className="w-full max-w-sm rounded-3xl bg-[#F8F3EA] px-6 py-6">
          <View className="items-center">
            <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-primary/15">
              <Ionicons name="chatbubbles-outline" size={28} color="#171717" />
            </View>
            <Text className="text-center text-xl font-bold text-neutral-900">
              Need assistance?
            </Text>
            <Text className="mt-2 text-center text-sm leading-5 text-neutral-600">
              Message the WENS FORCE support team on WhatsApp.
            </Text>
          </View>

          <View className="mt-6 gap-3">
            <Button onPress={onConfirm}>Message us on WhatsApp</Button>
            <Button variant="outline" onPress={onClose}>
              Not now
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
