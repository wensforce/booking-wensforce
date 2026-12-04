import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";

/**
 * Compact select used in the bookings filter bar.
 *
 * @param {object} props
 * @param {string} props.value
 * @param {(value: string) => void} props.onValueChange
 * @param {{ label: string; value: string }[]} props.items
 * @param {string} [props.placeholder]
 * @param {boolean} [props.compact=false]
 * @param {boolean} [props.searchable=false] - Filter the open list locally. Does not call an API.
 * @param {string} [props.searchPlaceholder="Search"]
 * @returns {import("react").ReactElement}
 */
export default function BookingFilterSelect({
  value,
  onValueChange,
  items,
  placeholder = "Select",
  compact = false,
  searchable = false,
  searchPlaceholder = "Search",
}) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const selected = useMemo(
    () => items.find((item) => item.value === value)?.label ?? placeholder,
    [items, placeholder, value],
  );
  const visibleItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!searchable || !query) return items;
    return items.filter(
      (item) => item.value !== "" && item.label.toLowerCase().includes(query),
    );
  }, [items, searchQuery, searchable]);

  const close = () => {
    setOpen(false);
    setSearchQuery("");
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={placeholder}
        onPress={() => {
          setSearchQuery("");
          setOpen(true);
        }}
        className={`flex-row items-center justify-between rounded-2xl border border-neutral-200 bg-white px-3 ${
          compact ? "min-h-[44px] py-2.5" : "min-h-[42px] py-2"
        }`}
      >
        <Text className="mr-2 flex-1 text-[13px] text-neutral-900" numberOfLines={1}>
          {selected}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#A3A3A3" />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={close}
      >
        <View className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            className="absolute inset-0 bg-black/40"
          />
          <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-center px-6">
          <View
            className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white"
            style={{ height: Platform.OS === "web" ? 420 : 360 }}
          >
            <View className="border-b border-neutral-100 px-4 py-3">
              <Text className="text-sm font-semibold text-neutral-900">{placeholder}</Text>
            </View>
            {searchable ? (
              <View className="flex-row items-center border-b border-neutral-100 px-4">
                <Ionicons name="search-outline" size={16} color="#A3A3A3" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor="#A3A3A3"
                  autoCorrect={false}
                  autoCapitalize="words"
                  className="min-h-[44px] flex-1 px-2 text-[13px] text-neutral-900"
                />
              </View>
            ) : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flex: 1 }}
              contentContainerStyle={
                visibleItems.length === 0 ? { flexGrow: 1, justifyContent: "center" } : undefined
              }
            >
              {visibleItems.length === 0 ? (
                <Text className="px-4 py-6 text-center text-sm text-neutral-400">
                  No matches.
                </Text>
              ) : null}
              {visibleItems.map((item) => {
                const selectedItem = item.value === value;
                return (
                  <Pressable
                    key={item.value || "all"}
                    onPress={() => {
                      onValueChange(item.value);
                      close();
                    }}
                    className={`flex-row items-center justify-between px-4 py-3.5 ${
                      selectedItem ? "bg-neutral-50" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-sm ${
                        selectedItem
                          ? "font-semibold text-neutral-900"
                          : "text-neutral-700"
                      }`}
                    >
                      {item.label}
                    </Text>
                    {selectedItem ? (
                      <Ionicons name="checkmark" size={18} color="#171717" />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </>
  );
}
