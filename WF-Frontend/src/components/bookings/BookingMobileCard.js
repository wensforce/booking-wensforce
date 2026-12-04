import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import {
  formatBookingAmount,
  formatBookingCurrency,
  formatBookingHours,
  formatBookingWhen,
  getBookingCurrency,
  getBookingPaymentStatus,
  getEntityMeta,
} from "../../lib/bookingDisplay";
import { bookingGstSummary } from "../../lib/gst";
import BookingStatusChip from "./BookingStatusChip";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
function LabeledRow({ label, children }) {
  return (
    <View className="flex-row items-center justify-between gap-3 py-1">
      <Text className="shrink-0 text-[11px] font-medium text-neutral-400">
        {label}
      </Text>
      <View className="min-w-0 flex-1 items-end">{children}</View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {object} props.booking
 * @param {boolean} [props.isAdmin=false]
 * @param {() => void} props.onViewDetails
 * @param {(booking: object) => void} [props.onDownloadInvoice]
 * @returns {import("react").ReactElement}
 */
export default function BookingMobileCard({
  booking,
  isAdmin = false,
  onViewDetails,
  onDownloadInvoice,
}) {
  const entity = getEntityMeta(booking.entity_type);
  const start = formatBookingWhen(booking.booking_start);
  const end = formatBookingWhen(booking.booking_end);
  const created = formatBookingWhen(booking.created_at);
  const gst = bookingGstSummary(booking);

  const schedule =
    start.date === "—"
      ? "—"
      : `${start.date}${start.time ? ` ${start.time}` : ""}${
          end.date !== "—"
            ? ` — ${end.date}${end.time ? ` ${end.time}` : ""}`
            : ""
        }`;

  return (
    <View className="mx-0.5 rounded-2xl border border-neutral-200 bg-white">
    <Pressable
      accessibilityRole="button"
      onPress={onViewDetails}
      className="px-3 py-2.5"
    >
      <View className="flex-row items-center gap-2.5">
        <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100">
          <Ionicons name={entity.icon} size={16} color="#171717" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold text-neutral-900" numberOfLines={1}>
            {entity.label}
          </Text>
          <Text className="mt-0.5 text-xs text-neutral-400" numberOfLines={2}>
            {schedule}
          </Text>
          {isAdmin && booking.booking_id ? (
            <Text className="mt-0.5 text-xs text-neutral-500" numberOfLines={1}>
              {booking.booking_id}
              {booking.invoice_no ? ` · ${booking.invoice_no}` : ""}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="mt-2 border-t border-neutral-100 pt-2">
        <LabeledRow label="Amount">
          <Text className="text-[13px] font-semibold text-neutral-900">
            {formatBookingAmount(booking.amount)}
          </Text>
        </LabeledRow>
        {gst ? (
          <LabeledRow label={gst.label}>
            <Text className="text-[13px] font-medium text-neutral-900">
              {gst.amount == null ? "—" : formatBookingAmount(gst.amount)}
            </Text>
          </LabeledRow>
        ) : null}
        <LabeledRow label="Currency">
          <Text className="text-[13px] font-medium text-neutral-900">
            {formatBookingCurrency(getBookingCurrency(booking))}
          </Text>
        </LabeledRow>
        <LabeledRow label="Hours">
          <Text className="text-[13px] font-medium text-neutral-900">
            {formatBookingHours(booking.hours)}
          </Text>
        </LabeledRow>
        <LabeledRow label="Booking status">
          <BookingStatusChip status={booking.status} />
        </LabeledRow>
        <LabeledRow label="Payment status">
          <BookingStatusChip status={getBookingPaymentStatus(booking)} kind="payment" />
        </LabeledRow>
      </View>

      <Text className="mt-1.5 text-[10px] text-neutral-400" numberOfLines={1}>
        Created {created.combined}
      </Text>
    </Pressable>
    {booking.invoice_no && onDownloadInvoice ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Download invoice ${booking.invoice_no}`}
        onPress={() => onDownloadInvoice(booking)}
        className="mb-2.5 ml-3 self-start rounded-full bg-neutral-900 px-3 py-1.5"
      >
        <Text className="text-[12px] font-semibold text-white">Download PDF</Text>
      </Pressable>
    ) : null}
    </View>
  );
}
