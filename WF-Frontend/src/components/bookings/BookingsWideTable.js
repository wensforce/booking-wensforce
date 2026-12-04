import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  CARD_SHADOW,
  formatBookingAmount,
  formatBookingHours,
  formatBookingWhen,
  getBookingPaymentStatus,
  getEntityMeta,
} from "../../lib/bookingDisplay";
import { bookingGstSummary } from "../../lib/gst";
import BookingStatusChip from "./BookingStatusChip";

const BASE_COLUMNS = [
  { key: "entity", label: "Entity Type", width: 170 },
  { key: "amount", label: "Amount", width: 120 },
  { key: "hours", label: "Hours", width: 80 },
  { key: "start", label: "Start Date & Time", width: 140 },
  { key: "end", label: "End Date & Time", width: 140 },
  { key: "status", label: "Booking Status", width: 130 },
  { key: "payment", label: "Payment Status", width: 130 },
  { key: "created", label: "Created At", width: 140 },
  { key: "action", label: "Action", width: 150 },
];

const ADMIN_COLUMNS = [
  { key: "booking_id", label: "Booking ID", width: 130 },
  { key: "invoice_no", label: "Invoice", width: 170 },
  { key: "id", label: "Row ID", width: 180 },
  ...BASE_COLUMNS,
];

/**
 * @param {object} props
 * @param {unknown} props.value
 * @returns {import("react").ReactElement}
 */
function TextCell({ width, value }) {
  const text = typeof value === "string" && value.trim() ? value.trim() : "—";
  return (
    <View style={{ width, paddingRight: 12 }}>
      <Text className="text-[13px] text-neutral-700" numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function DateTimeCell({ value }) {
  const stamp = formatBookingWhen(value);
  return (
    <View>
      <Text className="text-[13px] font-medium text-neutral-900">{stamp.date}</Text>
      {stamp.time ? (
        <Text className="mt-0.5 text-[11px] text-neutral-400">{stamp.time}</Text>
      ) : null}
    </View>
  );
}

/**
 * @param {object} props
 * @param {object[]} props.bookings
 * @param {(booking: object) => void} props.onViewDetails
 * @param {(booking: object) => void} [props.onDownloadInvoice]
 * @param {boolean} [props.isAdmin=false]
 * @returns {import("react").ReactElement}
 */
export default function BookingsWideTable({
  bookings,
  onViewDetails,
  onDownloadInvoice,
  isAdmin = false,
}) {
  const columns = isAdmin ? ADMIN_COLUMNS : BASE_COLUMNS;
  const minWidth = columns.reduce((sum, column) => sum + column.width, 0);

  return (
    <View className="overflow-hidden rounded-[28px] bg-white" style={CARD_SHADOW}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth }}>
          <View className="flex-row items-center border-b border-neutral-100 px-5 py-3.5">
            {columns.map((col) => (
              <View key={col.key} style={{ width: col.width, paddingRight: 12 }}>
                <Text className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  {col.label}
                </Text>
              </View>
            ))}
          </View>

          {bookings.map((booking, index) => {
            const entity = getEntityMeta(booking.entity_type);
            const created = formatBookingWhen(booking.created_at);
            const gst = bookingGstSummary(booking);

            const rowEdge = {
              borderBottomWidth: index === bookings.length - 1 ? 0 : 1,
              borderBottomColor: "#F5F5F5",
            };

            return (
              <View
                key={booking.id}
                className="flex-row items-center px-5 py-4"
                style={rowEdge}
              >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View details for ${booking.booking_id || booking.id}`}
                onPress={() => onViewDetails(booking)}
                className="flex-row items-center active:bg-neutral-50"
                style={({ pressed }) => ({
                  backgroundColor: pressed ? "#FAFAFA" : "transparent",
                  cursor: "pointer",
                })}
              >
                {isAdmin ? (
                  <>
                    <TextCell width={130} value={booking.booking_id} />
                    <TextCell width={170} value={booking.invoice_no} />
                    <TextCell width={180} value={booking.id} />
                  </>
                ) : null}
                <View
                  className="flex-row items-center gap-2.5"
                  style={{ width: 170, paddingRight: 12 }}
                >
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100">
                    <Ionicons name={entity.icon} size={16} color="#171717" />
                  </View>
                  <Text className="flex-1 text-[13px] text-neutral-700" numberOfLines={1}>
                    {entity.label}
                  </Text>
                </View>
                <View style={{ width: 120, paddingRight: 12 }}>
                  <Text className="text-[13px] font-semibold text-neutral-900">
                    {formatBookingAmount(booking.amount)}
                  </Text>
                  {gst ? (
                    <Text className="mt-0.5 text-[11px] text-neutral-400" numberOfLines={2}>
                      {gst.label}
                    </Text>
                  ) : null}
                </View>
                <View style={{ width: 80, paddingRight: 12 }}>
                  <Text className="text-[13px] text-neutral-700">
                    {formatBookingHours(booking.hours)}
                  </Text>
                </View>
                <View style={{ width: 140, paddingRight: 12 }}>
                  <DateTimeCell value={booking.booking_start} />
                </View>
                <View style={{ width: 140, paddingRight: 12 }}>
                  <DateTimeCell value={booking.booking_end} />
                </View>
                <View style={{ width: 130, paddingRight: 12 }}>
                  <BookingStatusChip status={booking.status} />
                </View>
                <View style={{ width: 130, paddingRight: 12 }}>
                  <BookingStatusChip status={getBookingPaymentStatus(booking)} kind="payment" />
                </View>
                <View style={{ width: 140, paddingRight: 12 }}>
                  <Text className="text-[13px] text-neutral-700">{created.date}</Text>
                  {created.time ? (
                    <Text className="mt-0.5 text-[11px] text-neutral-400">
                      {created.time}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              <View style={{ width: 150, paddingRight: 12 }} className="gap-1">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onViewDetails(booking)}
                >
                  <Text className="text-[13px] font-semibold text-neutral-900">
                    View Details
                  </Text>
                </Pressable>
                {booking.invoice_no && onDownloadInvoice ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Download invoice ${booking.invoice_no}`}
                    onPress={() => onDownloadInvoice(booking)}
                  >
                    <Text className="text-[13px] font-semibold text-neutral-900 underline">
                      Download PDF
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {bookings.length === 0 ? (
        <View className="items-center px-6 py-12">
          <Text className="text-sm text-neutral-400">
            No bookings match these filters.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
