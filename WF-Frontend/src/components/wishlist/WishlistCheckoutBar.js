import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

const GOLD = "#F5B400";

/**
 * Sticky wishlist checkout. Compact is a full-width dock. Wide is a rounded
 * footer on the content column, with the bill opening above the action row.
 *
 * @param {object} props
 * @param {boolean} props.compact
 * @param {{ label: string, value: string, tone?: "tax" }[]} props.rows
 * @param {string} props.payable
 * @param {string} props.caption
 * @param {string|null} props.note
 * @param {boolean} [props.canPay]
 * @param {boolean} props.busy
 * @param {boolean} props.checkingOut
 * @param {() => void} props.onCheckout
 * @param {(height: number) => void} [props.onHeight]
 * @returns {import("react").ReactElement}
 */
export default function WishlistCheckoutBar({
  compact,
  rows,
  payable,
  caption,
  note,
  canPay = true,
  busy,
  checkingOut,
  onCheckout,
  onHeight,
}) {
  const [open, setOpen] = useState(false);

  return (
    <View
      className="absolute bottom-0 left-0 right-0"
      pointerEvents="box-none"
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
    >
      <View>
        <View
          className="border-t border-neutral-200 bg-white"
          style={{
            shadowColor: "#0B0B0B",
            shadowOpacity: 0.08,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: -6 },
            elevation: 8,
            borderTopLeftRadius: compact ? 0 : 24,
            borderTopRightRadius: compact ? 0 : 24,
            overflow: "hidden",
          }}
        >
          {open ? (
            <ScrollView
              style={{ maxHeight: compact ? 240 : 280 }}
              contentContainerStyle={{
                paddingHorizontal: compact ? 16 : 24,
                paddingTop: 14,
                paddingBottom: 8,
              }}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
            >
              <View className="gap-2">
                {rows.map((row, index) => (
                  <View
                    key={`${row.label}-${index}`}
                    className="flex-row items-start justify-between gap-3"
                    style={row.tone === "tax" ? { paddingLeft: 12 } : undefined}
                  >
                    <Text
                      className={`min-w-0 flex-1 text-xs ${
                        row.tone === "tax" ? "text-neutral-400" : "text-neutral-600"
                      }`}
                      numberOfLines={2}
                    >
                      {row.label}
                    </Text>
                    <Text className="shrink-0 text-xs font-semibold text-neutral-900">
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>
              <View className="mt-3 flex-row items-center justify-between gap-3 border-t border-neutral-100 pt-3">
                <Text className="text-xs font-semibold text-neutral-900">Payable</Text>
                <Text className="text-sm font-bold text-neutral-900">{payable}</Text>
              </View>
              {note ? (
                <Text className="mt-2 text-xs leading-4 text-neutral-500">{note}</Text>
              ) : null}
            </ScrollView>
          ) : null}

          <View className={`flex-row items-center gap-3 py-3 ${compact ? "px-4" : "px-6"}`}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={open ? "Hide bill summary" : "Show bill summary"}
              accessibilityState={{ expanded: open }}
              onPress={() => setOpen((current) => !current)}
              className="h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 active:opacity-80"
            >
              <Ionicons name={open ? "chevron-down" : "chevron-up"} size={18} color="#171717" />
            </Pressable>

            <View className="min-w-0 flex-1">
              <Text className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                {caption}
              </Text>
              <Text className="text-xl font-bold text-neutral-900" numberOfLines={1}>
                {payable}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Checkout entire wishlist"
              disabled={busy || !canPay}
              onPress={onCheckout}
              className={`h-11 shrink-0 flex-row items-center justify-center rounded-xl px-4 ${
                busy || !canPay ? "opacity-70" : "active:opacity-90"
              }`}
              style={{ backgroundColor: GOLD, minWidth: compact ? 132 : 168 }}
            >
              {checkingOut ? (
                <ActivityIndicator color="#171717" />
              ) : (
                <Text className="text-sm font-bold text-black">Checkout all</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
