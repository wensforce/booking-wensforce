import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { verifyBookingPayment } from "../../api/booking.api";
import { verifyCreditPurchasePayment } from "../../api/credit.api";
import BookingStatusChip from "../bookings/BookingStatusChip";
import {
  formatBookingAmount,
  formatBookingWhen,
  formatStatusLabel,
  getEntityMeta,
} from "../../lib/bookingDisplay";
import { getApiErrorCode, getApiErrorMessage } from "../../lib/apiError";

const BOOKINGS_PATH = "/(main)/(tabs)/(bookings)/bookings";
const CREDITS_PATH = "/(main)/(tabs)/(credits)/credits";
const HOME_PATH = "/(main)/(tabs)/home";
const VERIFY_ATTEMPTS = 6;
const VERIFY_DELAY_MS = 1500;

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isNotFoundError(error) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "status" in error.response &&
    error.response.status === 404
  ) {
    return true;
  }

  return getApiErrorCode(error) === "NOT_FOUND";
}

/**
 * @param {object} data
 * @returns {string}
 */
function readPaymentStatus(data) {
  const raw = data?.paymentStatus ?? data?.payment_status ?? "";
  return String(raw).toLowerCase();
}

/**
 * Purchases on a verified payment. Prefers the `bookings` array, then the
 * single-booking fields older responses returned.
 *
 * @param {object|null} payload
 * @returns {object[]}
 */
function readPurchases(payload) {
  if (Array.isArray(payload?.bookings) && payload.bookings.length > 0) {
    return payload.bookings;
  }
  if (!payload?.bookingId) return [];
  return [
    {
      id: payload.bookingId,
      status: payload.status ?? null,
      entityType: payload.entityType ?? null,
      entityId: payload.entityId ?? null,
      amount: payload.amount ?? null,
      hours: payload.hours ?? null,
      km: payload.km ?? null,
      pickupAddress: null,
      dropAddress: null,
      location: null,
      notes: null,
      packageKey: null,
      name: null,
      label: null,
      bookingStart: payload.bookingStart ?? null,
      bookingEnd: payload.bookingEnd ?? null,
    },
  ];
}

/**
 * @param {object} purchase
 * @returns {string}
 */
function purchaseTitle(purchase) {
  if (typeof purchase.name === "string" && purchase.name.trim()) return purchase.name.trim();
  return getEntityMeta(purchase.entityType).label;
}

/**
 * @param {object} purchase
 * @returns {string}
 */
function purchasePackage(purchase) {
  const parts = [];
  if (purchase.hours != null && purchase.hours !== "") parts.push(`${purchase.hours} hrs`);
  if (purchase.km != null && purchase.km !== "") parts.push(`${purchase.km} km`);
  if (typeof purchase.packageKey === "string" && purchase.packageKey.trim()) {
    parts.push(purchase.packageKey.trim());
  }
  return parts.join(" · ");
}

/**
 * @param {unknown} start
 * @param {unknown} end
 * @returns {string}
 */
function purchaseWhen(start, end) {
  const from = formatBookingWhen(start);
  const to = formatBookingWhen(end);
  const fromLabel = from.time ? `${from.date} · ${from.time}` : from.date;
  const toLabel = to.time ? `${to.date} · ${to.time}` : to.date;
  if (fromLabel === "—" && toLabel === "—") return "";
  if (toLabel === "—") return fromLabel;
  return `${fromLabel} – ${toLabel}`;
}

/**
 * Cashfree return confirmation — verifies the order and lists every purchase on it.
 *
 * @param {object} props
 * @param {string} [props.orderId]
 * @returns {import("react").ReactElement}
 */
export default function PaymentReturnView({ orderId }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  /** @type {"booking"|"credits"|null} */
  const [kind, setKind] = useState(null);
  const [verifyPayload, setVerifyPayload] = useState(null);

  const loadResult = useCallback(async () => {
    if (!orderId) {
      setLoadError("Missing payment order id.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    try {
      let bookingVerify = null;
      let lastError = null;

      for (let attempt = 0; attempt < VERIFY_ATTEMPTS; attempt += 1) {
        try {
          bookingVerify = await verifyBookingPayment(orderId);
          const status = readPaymentStatus(bookingVerify);
          if (status !== "pending" || attempt === VERIFY_ATTEMPTS - 1) {
            break;
          }
        } catch (error) {
          lastError = error;
          if (!isNotFoundError(error)) {
            throw error;
          }
          break;
        }

        await wait(VERIFY_DELAY_MS);
      }

      if (bookingVerify?.bookingId || (Array.isArray(bookingVerify?.bookings) && bookingVerify.bookings.length > 0)) {
        setKind("booking");
        setVerifyPayload(bookingVerify);
        return;
      }

      let creditVerify = await verifyCreditPurchasePayment(orderId);
      let creditStatus = readPaymentStatus(creditVerify);

      for (
        let attempt = 0;
        attempt < VERIFY_ATTEMPTS && creditStatus === "pending";
        attempt += 1
      ) {
        await wait(VERIFY_DELAY_MS);
        creditVerify = await verifyCreditPurchasePayment(orderId);
        creditStatus = readPaymentStatus(creditVerify);
      }

      if (creditVerify?.purchaseId || creditVerify?.cashfreeOrderId) {
        setKind("credits");
        setVerifyPayload(creditVerify);
        return;
      }

      throw lastError ?? new Error("Could not load payment details.");
    } catch (error) {
      setKind(null);
      setVerifyPayload(null);
      setLoadError(
        getApiErrorMessage(error, "Could not confirm this payment."),
      );
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadResult();
  }, [loadResult]);

  const purchases = readPurchases(verifyPayload);
  const paymentStatus = readPaymentStatus(verifyPayload);
  const bookingStatus = String(verifyPayload?.status ?? purchases[0]?.status ?? "").toLowerCase();
  const paid = paymentStatus === "paid";
  const failed = paymentStatus === "failed" || bookingStatus === "cancelled";
  const pending = !paid && !failed;
  const amount = formatBookingAmount(verifyPayload?.amount ?? verifyPayload?.amountPaise);
  const purchaseCount = purchases.length;

  return (
    <View
      className="min-h-0 flex-1 bg-white"
      style={{ maxHeight: Platform.OS === "web" ? "100vh" : "100%" }}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow items-center px-6 py-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-2xl rounded-3xl border border-neutral-200 bg-white px-6 py-8">
          {isLoading ? (
            <View className="items-center py-10">
              <BubbleBufferLoader />
              <Text className="mt-4 text-center text-base font-semibold text-neutral-900">
                Confirming payment
              </Text>
              <Text className="mt-2 text-center text-sm text-neutral-500">
                Fetching status from Cashfree and your booking record.
              </Text>
            </View>
          ) : loadError ? (
            <View className="items-center">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-red-50">
                <Ionicons name="alert-circle" size={28} color="#B91C1C" />
              </View>
              <Text className="mt-4 text-center text-xl font-bold text-neutral-900">
                Payment not confirmed
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-neutral-500">
                {loadError}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void loadResult()}
                className="mt-6 rounded-full bg-primary px-6 py-3 active:opacity-90"
              >
                <Text className="text-sm font-bold text-black">Try again</Text>
              </Pressable>
            </View>
          ) : (
            <View>
              <View className="items-center">
                <View
                  className={`h-14 w-14 items-center justify-center rounded-full ${
                    paid
                      ? "bg-emerald-50"
                      : failed
                        ? "bg-red-50"
                        : "bg-amber-50"
                  }`}
                >
                  <Ionicons
                    name={
                      paid
                        ? "checkmark-circle"
                        : failed
                          ? "close-circle"
                          : "time"
                    }
                    size={28}
                    color={paid ? "#15803D" : failed ? "#B91C1C" : "#B45309"}
                  />
                </View>
                <Text className="mt-4 text-center text-2xl font-bold text-neutral-900">
                  {paid
                    ? kind === "credits"
                      ? "Credits added"
                      : purchaseCount > 1
                        ? "Order confirmed"
                        : "Booking confirmed"
                    : failed
                      ? "Payment failed"
                      : "Payment pending"}
                </Text>
                <Text className="mt-2 text-center text-sm leading-5 text-neutral-500">
                  {paid
                    ? kind === "credits"
                      ? "Your wallet has been updated."
                      : purchaseCount > 1
                        ? `${purchaseCount} bookings are saved. Each one is listed below.`
                        : "Your booking is saved. You can review it anytime in Bookings."
                    : failed
                      ? "The payment did not complete. You can start a new booking from the profile."
                      : "Cashfree has not marked this order as paid yet. Refresh in a moment."}
                </Text>
              </View>

              <View className="mt-5 flex-row flex-wrap justify-center gap-2">
                {kind === "booking" ? (
                  <BookingStatusChip status={bookingStatus || booking?.status} />
                ) : null}
                <BookingStatusChip
                  status={paymentStatus || "pending"}
                  kind="payment"
                />
              </View>

              <View className="mt-6 border-t border-neutral-200 pt-4">
                {kind === "booking" ? (
                  <>
                    <DetailRow label="Items" value={String(purchaseCount || "—")} />
                    <DetailRow label="Total" value={amount} />
                    <DetailRow label="Payment status" value={formatStatusLabel(paymentStatus)} />
                    <DetailRow label="Order ID" value={orderId} />
                    <View className="mt-4 gap-3">
                      {purchases.map((purchase, index) => (
                        <PurchaseCard key={purchase.id ?? index} purchase={purchase} />
                      ))}
                    </View>
                  </>
                ) : (
                  <>
                    <DetailRow
                      label="Credits"
                      value={String(verifyPayload?.credits ?? "—")}
                    />
                    <DetailRow
                      label="Amount"
                      value={formatBookingAmount(verifyPayload?.amountPaise, true)}
                    />
                    <DetailRow
                      label="Wallet after"
                      value={String(verifyPayload?.balanceAfter ?? "—")}
                    />
                    <DetailRow
                      label="Payment status"
                      value={formatStatusLabel(paymentStatus)}
                    />
                    <DetailRow label="Order ID" value={orderId} />
                  </>
                )}
              </View>

              <View className="mt-8 gap-3">
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.replace(kind === "credits" ? CREDITS_PATH : BOOKINGS_PATH)
                  }
                  className="items-center rounded-full bg-primary px-6 py-3.5 active:opacity-90"
                >
                  <Text className="text-sm font-bold text-black">
                    {kind === "credits" ? "View credits" : "View bookings"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.replace(HOME_PATH)}
                  className="items-center rounded-full border border-neutral-200 px-6 py-3.5 active:opacity-80"
                >
                  <Text className="text-sm font-semibold text-neutral-800">
                    Back to home
                  </Text>
                </Pressable>
                {pending ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void loadResult()}
                    className="items-center py-1 active:opacity-80"
                  >
                    <Text className="text-sm font-semibold text-primary">
                      Refresh status
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * @param {object} props
 * @param {object} props.purchase
 * @returns {import("react").ReactElement}
 */
function PurchaseCard({ purchase }) {
  const entity = getEntityMeta(purchase.entityType);
  const packageLabel = purchasePackage(purchase);
  const when = purchaseWhen(purchase.bookingStart, purchase.bookingEnd);
  const route =
    purchase.pickupAddress && purchase.dropAddress
      ? `${purchase.pickupAddress} → ${purchase.dropAddress}`
      : purchase.location || "";

  return (
    <View className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-bold text-neutral-900" numberOfLines={2}>
            {purchaseTitle(purchase)}
          </Text>
          <Text className="mt-0.5 text-xs text-neutral-500">
            {purchase.label || entity.label}
          </Text>
        </View>
        <Text className="text-sm font-bold text-neutral-900">
          {formatBookingAmount(purchase.amount)}
        </Text>
      </View>
      {packageLabel ? (
        <Text className="mt-2 text-xs font-semibold text-neutral-700">{packageLabel}</Text>
      ) : null}
      {when ? <Text className="mt-1 text-xs text-neutral-600">{when}</Text> : null}
      {route ? <Text className="mt-1 text-xs leading-5 text-neutral-600">{route}</Text> : null}
      {purchase.notes ? (
        <Text className="mt-1 text-xs leading-5 text-neutral-500">{purchase.notes}</Text>
      ) : null}
      <View className="mt-2 self-start">
        <BookingStatusChip status={purchase.status} />
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @returns {import("react").ReactElement}
 */
function DetailRow({ label, value }) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-2">
      <Text className="text-xs font-medium text-neutral-400">{label}</Text>
      <Text className="max-w-[62%] text-right text-sm font-medium text-neutral-900">
        {value || "—"}
      </Text>
    </View>
  );
}
