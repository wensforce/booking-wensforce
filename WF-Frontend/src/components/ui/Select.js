import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import Input from "./input";

/**
 * @typedef {{ label: string; value: string }} SelectOption
 */

/**
 * Themed select field with a bottom-sheet option list.
 * Matches Input surface styling: rounded-2xl, border-white/10, bg-surface.
 *
 * @param {object} props
 * @param {string} [props.label] - Field label shown above the trigger.
 * @param {string} props.value - Currently selected value.
 * @param {(value: string) => void} props.onValueChange - Selection handler.
 * @param {SelectOption[]} [props.items=[]] - Dropdown options.
 * @param {string} [props.placeholder="Select an option"] - Placeholder when nothing is selected.
 * @param {boolean} [props.enabled=true] - Disables interaction when false.
 * @param {boolean} [props.searchable=false] - Shows a search field inside the sheet.
 * @param {string} [props.searchPlaceholder="Search..."] - Placeholder for the search field.
 * @param {string} [props.triggerLabel] - Optional label shown on the trigger instead of the selected item label.
 * @param {boolean} [props.compact=false] - Borderless trigger for embedding inside another field.
 * @param {string} [props.className=""] - Additional NativeWind classes.
 * @returns {import("react").ReactElement}
 */
export default function Select({
  label,
  value,
  onValueChange,
  items = [],
  placeholder = "Select an option",
  enabled = true,
  searchable = false,
  searchPlaceholder = "Search...",
  triggerLabel,
  compact = false,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const selectedLabel = useMemo(
    () => items.find((item) => item.value === value)?.label,
    [items, value],
  );
  const displayLabel = triggerLabel ?? selectedLabel;

  const filteredItems = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return items;

    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => item.label.toLowerCase().includes(query));
  }, [items, searchQuery, searchable]);

  const sheetTitle = label ?? placeholder;
  const listMaxHeight = Math.min(searchable ? 260 : 280, windowHeight * 0.36);
  const isWeb = Platform.OS === "web";

  const closeSheet = () => {
    setOpen(false);
    setSearchQuery("");
  };

  const handleSelect = (itemValue) => {
    onValueChange(itemValue);
    closeSheet();
  };

  useEffect(() => {
    if (!open) {
      setSearchQuery("");
    }
  }, [open]);

  return (
    <View className={`gap-2 ${className}`}>
      {label ? (
        <Text className="text-sm font-medium text-foreground">{label}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !enabled, expanded: open }}
        accessibilityLabel={label ?? selectedLabel ?? placeholder}
        onPress={() => enabled && setOpen(true)}
        disabled={!enabled}
        className={
          compact
            ? `flex-row items-center gap-1 px-3 py-4 ${
                enabled ? "active:opacity-80" : "opacity-50"
              }`
            : `flex-row items-center justify-between rounded-2xl border border-white/10 bg-surface px-4 py-4 ${
                enabled ? "active:opacity-80" : "opacity-50"
              } ${open ? "border-primary/40" : ""}`
        }
      >
        <Text
          className={
            compact
              ? "text-base text-foreground"
              : `flex-1 pr-3 text-base ${
                  displayLabel ? "text-foreground" : "text-muted"
                }`
          }
          numberOfLines={1}
        >
          {displayLabel ?? placeholder}
        </Text>

        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={compact ? 16 : 20}
          color={open ? "#F5B400" : "#9CA3AF"}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType={isWeb ? "none" : "slide"}
        onRequestClose={closeSheet}
      >
        <View className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close selection"
            onPress={closeSheet}
            className="absolute inset-0 bg-black/60"
          />
          <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-end">
          <View
            className={`w-full bg-background px-4 pt-3 ${
              isWeb
                ? "mb-6 rounded-3xl border border-white/10"
                : "rounded-t-3xl border-t border-white/10"
            }`}
            style={{
              maxWidth: isWeb ? WEB_MAX_CONTENT_WIDTH : undefined,
              paddingBottom: Math.max(insets.bottom, isWeb ? 16 : 20),
            }}
          >
            <View className="mb-4 self-center h-1 w-10 rounded-full bg-white/20" />

            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-foreground">{sheetTitle}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={closeSheet}
                hitSlop={12}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface"
              >
                <Ionicons name="close" size={20} color="#9CA3AF" />
              </Pressable>
            </View>

            {searchable && items.length > 0 ? (
              <View className="relative mb-4">
                <Input
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={searchPlaceholder}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  clearButtonMode="while-editing"
                  className="pr-11"
                />
                <View className="pointer-events-none absolute right-4 top-0 h-full justify-center">
                  <Ionicons name="search" size={18} color="#9CA3AF" />
                </View>
              </View>
            ) : null}

            {items.length === 0 ? (
              <View className="items-center rounded-2xl bg-surface px-4 py-8">
                <Ionicons name="list-outline" size={28} color="#9CA3AF" />
                <Text className="mt-3 text-center text-base text-muted">
                  No options available
                </Text>
              </View>
            ) : filteredItems.length === 0 ? (
              <View className="items-center rounded-2xl bg-surface px-4 py-8">
                <Ionicons name="search-outline" size={28} color="#9CA3AF" />
                <Text className="mt-3 text-center text-base text-muted">
                  No results for &quot;{searchQuery.trim()}&quot;
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredItems}
                keyExtractor={(item) => item.value}
                style={{ maxHeight: listMaxHeight }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => {
                  const isSelected = item.value === value;

                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => handleSelect(item.value)}
                      className={`mb-2 flex-row items-center justify-between rounded-2xl border px-4 py-4 active:opacity-80 ${
                        isSelected
                          ? "border-primary/40 bg-primary/10"
                          : "border-transparent bg-surface"
                      }`}
                    >
                      <Text
                        className={`flex-1 pr-3 text-base ${
                          isSelected ? "font-semibold text-primary" : "text-foreground"
                        }`}
                      >
                        {item.label}
                      </Text>

                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={22} color="#F5B400" />
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </View>
  );
}
