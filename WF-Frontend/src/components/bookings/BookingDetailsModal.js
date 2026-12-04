import { Ionicons } from "@expo/vector-icons";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  formatBookingAmount,
  formatBookingHours,
  formatBookingWhen,
  formatStatusLabel,
  getBookingPaymentStatus,
  getEntityMeta,
} from "../../lib/bookingDisplay";
import { bookingGstSummary } from "../../lib/gst";
import BookingStatusChip from "./BookingStatusChip";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @returns {import("react").ReactElement}
 */
function textOrDash(value) {
  if (value == null || value === "") return "—";
  return String(value);
}

/**
 * @param {object|null|undefined} booking
 * @returns {string}
 */
function formatClientPhone(booking) {
  const phone = typeof booking?.phone === "string" ? booking.phone.trim() : "";
  if (!phone) return "—";
  const code = typeof booking?.country_code === "string" ? booking.country_code.trim() : "";
  if (!code) return phone;
  const prefix = code.startsWith("+") ? code : `+${code}`;
  return phone.startsWith("+") || phone.startsWith(prefix) ? phone : `${prefix} ${phone}`;
}

function readDetails(booking) {
  const details = booking?.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) return {};
  return details;
}

function readProductName(booking) {
  const snapshot = readDetails(booking).snapshot;
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return "";
  return typeof snapshot.name === "string" ? snapshot.name.trim() : "";
}

/**
 * Location stored on the booking: route, single address, or the details city.
 *
 * @param {object|null|undefined} booking
 * @returns {string}
 */
function readLocation(booking) {
  const pickup = typeof booking?.pickup_address === "string" ? booking.pickup_address.trim() : "";
  const drop = typeof booking?.drop_address === "string" ? booking.drop_address.trim() : "";
  if (pickup && drop) return `${pickup} → ${drop}`;
  if (pickup || drop) return pickup || drop;
  const location = readDetails(booking).location;
  return typeof location === "string" ? location.trim() : "";
}

/**
 * Advance charged for the booking. The API stores that figure on `amount`,
 * and also on `details.advance` when the percentage was applied.
 *
 * @param {object|null|undefined} booking
 * @returns {unknown}
 */
function readAdvance(booking) {
  const advance = readDetails(booking).advance;
  if (typeof advance === "number" && Number.isFinite(advance)) return advance;
  return booking?.amount;
}

function DetailRow({ label, value }) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-2.5">
      <Text className="text-xs font-medium text-neutral-400">{label}</Text>
      <Text className="max-w-[60%] text-right text-sm font-medium text-neutral-900">
        {value}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {object|null} props.booking
 * @param {boolean} [props.isAdmin=false]
 * @param {boolean} [props.missing=false] 403 or 404 — do not render a booking.
 * @param {boolean} [props.loading=false]
 * @param {() => void} props.onClose
 * @param {(booking: object) => void} [props.onDownloadInvoice]
 * @returns {import("react").ReactElement}
 */
export default function BookingDetailsModal({
  booking,
  isAdmin = false,
  missing = false,
  loading = false,
  onClose,
  onDownloadInvoice,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const entity = getEntityMeta(booking?.entity_type);
  const start = formatBookingWhen(booking?.booking_start);
  const end = formatBookingWhen(booking?.booking_end);
  const created = formatBookingWhen(booking?.created_at);
  const phone = formatClientPhone(booking);
  const productName = readProductName(booking);
  const location = readLocation(booking);
  const startLabel = start.time ? `${start.date} · ${start.time}` : start.date;
  const endLabel = end.time ? `${end.date} · ${end.time}` : end.date;
  const gst = booking ? bookingGstSummary(booking) : null;

  return (
    <Modal
      visible={Boolean(booking) || missing || loading}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close booking details"
          onPress={onClose}
          className="absolute inset-0 bg-black/50"
        />
        <View
          className={`w-full bg-white px-6 pt-5 ${
            isWeb ? "mb-6 rounded-3xl" : "rounded-t-3xl"
          }`}
          style={{
            maxWidth: isWeb ? 520 : undefined,
            paddingBottom: Math.max(insets.bottom, 20),
          }}
        >
          <View className="mb-4 flex-row items-start justify-between">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-neutral-100">
                <Ionicons name={entity.icon} size={20} color="#171717" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-bold text-neutral-900">
                  {missing ? "Booking" : productName || entity.label}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100"
            >
              <Ionicons name="close" size={18} color="#737373" />
            </Pressable>
          </View>

          {loading ? (
            <Text className="py-8 text-center text-sm text-neutral-500">Loading booking…</Text>
          ) : missing || !booking ? (
            <View className="items-center py-8">
              <Ionicons name="alert-circle-outline" size={28} color="#737373" />
              <Text className="mt-3 text-center text-base font-bold text-neutral-900">
                Booking not found
              </Text>
              <Text className="mt-1 text-center text-sm text-neutral-500">
                This booking is not on your account.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
              <View className="mb-3 flex-row flex-wrap gap-2">
                <BookingStatusChip status={booking.status} />
                <BookingStatusChip status={getBookingPaymentStatus(booking)} kind="payment" />
              </View>
              <DetailRow label="Entity" value={entity.label} />
              {productName ? <DetailRow label="Name" value={productName} /> : null}
              <DetailRow label="Dates" value={`${startLabel} – ${endLabel}`} />
              <DetailRow label="Location" value={textOrDash(location)} />
              <DetailRow
                label="Payment status"
                value={formatStatusLabel(getBookingPaymentStatus(booking))}
              />
              <DetailRow label="Advance" value={formatBookingAmount(readAdvance(booking))} />
              {gst ? (
                <DetailRow
                  label={gst.label}
                  value={gst.amount == null ? "—" : formatBookingAmount(gst.amount)}
                />
              ) : null}
              {gst ? (
                <DetailRow label="Charged" value={formatBookingAmount(booking.amount)} />
              ) : null}
              {isAdmin ? (
                <>
                  <DetailRow label="Booking ID" value={textOrDash(booking.booking_id)} />
                  <DetailRow label="Invoice no." value={textOrDash(booking.invoice_no)} />
                  <DetailRow label="Row ID" value={textOrDash(booking.id)} />
                  <DetailRow label="User ID" value={textOrDash(booking.user_id)} />
                  <DetailRow label="Phone" value={phone} />
                  <DetailRow label="Entity ID" value={textOrDash(booking.entity_id)} />
                  <DetailRow label="Days" value={textOrDash(booking.days)} />
                  <DetailRow label="Km" value={textOrDash(booking.km)} />
                  <DetailRow label="Hours" value={formatBookingHours(booking.hours)} />
                  <DetailRow label="Created" value={created.combined} />
                  <DetailRow label="Booking status" value={formatStatusLabel(booking.status)} />
                </>
              ) : null}
              {!isAdmin && booking.invoice_no ? (
                <DetailRow label="Invoice no." value={textOrDash(booking.invoice_no)} />
              ) : null}
              {booking.invoice_no && onDownloadInvoice ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onDownloadInvoice(booking)}
                  className="mt-3 min-h-[44px] items-center justify-center rounded-2xl bg-neutral-900"
                >
                  <Text className="text-[13px] font-semibold text-white">
                    Download invoice PDF
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
