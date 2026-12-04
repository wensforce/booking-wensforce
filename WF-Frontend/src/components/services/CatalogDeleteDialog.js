import { Pressable, Text, View } from "react-native";

/**
 * @param {object} props
 * @param {string} props.name
 * @param {string} [props.error=""]
 * @param {boolean} [props.busy=false]
 * @param {() => void} props.onCancel
 * @param {() => void} props.onConfirm
 * @returns {import("react").ReactElement}
 */
export default function CatalogDeleteDialog({
  name,
  error = "",
  busy = false,
  onCancel,
  onConfirm,
}) {
  return (
    <View className="gap-3">
      <Text className="text-lg font-bold text-neutral-900">Delete {name}</Text>
      <Text className="text-sm leading-5 text-neutral-600">
        {error ||
          "Delete this category? Profiles that still use it must be edited or deleted first."}
      </Text>
      <View className="flex-row justify-end gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          className="rounded-xl px-4 py-2.5 active:opacity-70"
        >
          <Text className="text-sm font-semibold text-neutral-600">Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete"
          disabled={busy}
          onPress={onConfirm}
          className={`rounded-xl bg-red-600 px-4 py-2.5 active:opacity-90 ${busy ? "opacity-60" : ""}`}
        >
          <Text className="text-sm font-semibold text-white">
            {busy ? "Deleting" : "Delete"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
