import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { gstLabel, gstOnAmount } from "../../lib/gst";
import { themeColors } from "../../lib/theme";

/**
 * Whole-rupee advance, matching the booking API.
 *
 * @param {number} gross
 * @param {number|null} percentage
 * @returns {number|null}
 */
export function advanceAmount(gross, percentage) {
  if (percentage == null || !Number.isFinite(percentage)) return null;
  const advance = Math.round((gross * percentage) / 100);
  return advance >= 1 ? advance : null;
}

/**
 * @param {number} amount
 * @returns {string}
 */
function formatInr(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * Bill shown beside Proceed to Pay. The payable figure is the advance only.
 *
 * @param {object} props
 * @param {{ label: string, value: string }[]} props.rows
 * @param {number} props.gross
 * @param {number|null} props.percentage
 * @param {string|null} [props.rateError]
 * @param {string} props.borderColor
 * @param {string} props.backgroundColor
 * @param {import("react").ReactNode} props.actions
 * @param {boolean} [props.chargeFullAmount] Pay the gross total, the figure Cashfree charges for a full wishlist checkout.
 * @param {{ mode: "cgst_sgst"|"igst", rate: string }|null} [props.gst] Product GST. Added to the amount collected.
 * @returns {import("react").ReactElement}
 */
export default function BookingPaySummary({
  rows,
  gross,
  percentage,
  rateError = null,
  borderColor,
  backgroundColor,
  actions,
  chargeFullAmount = false,
  gst = null,
}) {
  const advance = advanceAmount(gross, percentage);
  const collected = chargeFullAmount ? gross : advance;
  const tax = gstOnAmount(collected, gst);
  const payable = tax ? tax.total : collected;
  const balance = advance == null ? null : gross - advance;
  const taxLabel = gstLabel(gst);
  const [open, setOpen] = useState(false);

  return (
    <View className="absolute bottom-0 left-0 right-0" style={{ backgroundColor }}>
      {open ? (
        <View
          className="gap-2 border-t px-4 pb-2 pt-3"
          style={{ borderTopColor: borderColor, backgroundColor }}
        >
          <View className="gap-1">
            {rows.map((row, index) => (
              <View key={`${row.label}-${index}`} className="flex-row items-start justify-between gap-3">
                <Text className="text-xs text-muted">{row.label}</Text>
                <Text className="shrink text-right text-xs font-semibold text-foreground">
                  {row.value}
                </Text>
              </View>
            ))}
            <View className="flex-row items-start justify-between gap-3">
              <Text className="text-xs text-muted">Total amount</Text>
              <Text className="text-xs font-semibold text-foreground">{formatInr(gross)}</Text>
            </View>
            {chargeFullAmount ? null : (
              <>
                <View className="flex-row items-start justify-between gap-3">
                  <Text className="text-xs text-muted">
                    {percentage == null ? "Booking charges" : `Booking charges (${percentage}%)`}
                  </Text>
                  <Text className="text-xs font-semibold text-foreground">
                    {advance == null ? "—" : formatInr(advance)}
                  </Text>
                </View>
                <View className="flex-row items-start justify-between gap-3">
                  <Text className="text-xs text-muted">Balance after booking charges</Text>
                <Text className="text-xs font-semibold text-foreground">
                  {balance == null ? "—" : formatInr(balance)}
                </Text>
              </View>
              </>
            )}
            {tax && taxLabel ? (
              <View className="flex-row items-start justify-between gap-3">
                <Text className="text-xs text-muted">{taxLabel}</Text>
                <Text className="text-xs font-semibold text-foreground">
                  {formatInr(tax.gstAmount)}
                </Text>
              </View>
            ) : null}
          </View>

          {rateError ? <Text className="text-xs text-red-500">{rateError}</Text> : null}
        </View>
      ) : null}

      <View
        className="flex-row items-center gap-3 border-t px-0 py-3"
        style={{ borderTopColor: borderColor, backgroundColor, paddingBottom: 12 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? "Hide bill summary" : "Show bill summary"}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((current) => !current)}
          className="h-9 w-9 items-center justify-center rounded-full border active:opacity-80"
          style={{ borderColor }}
        >
          <Ionicons
            name={open ? "chevron-down" : "chevron-up"}
            size={18}
            color={themeColors.foreground}
          />
        </Pressable>
        <View className="min-w-0 flex-1">
          <Text className="text-xs text-muted">Pay now</Text>
          <Text className="text-xl font-bold text-primary">
            {payable == null ? "—" : formatInr(payable)}
          </Text>
        </View>
        {actions}
      </View>
    </View>
  );
}
