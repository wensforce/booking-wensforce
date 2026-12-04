import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import LoginRequiredPrompt from "../auth/LoginRequiredPrompt";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { CARD_SHADOW, formatBookingAmount } from "../../lib/bookingDisplay";
import WishlistCheckoutBar from "./WishlistCheckoutBar";
import {
  wishlistBodyguardId,
  wishlistCheckoutAmount,
  wishlistItemTitle,
  wishlistLineGst,
  wishlistTotals,
} from "../../lib/wishlistDisplay";
import WishlistMobileCard from "./WishlistMobileCard";
import WishlistWideTable from "./WishlistWideTable";

/** iPad and large tablets stay on the compact UI, but need a wider column. */
const TABLET_COMPACT_MIN_WIDTH = 768;

/**
 * Centered content width for compact layouts. Phones keep the narrow cards.
 *
 * @param {number} windowWidth
 * @param {boolean} compact
 * @returns {number|undefined}
 */
function compactColumnMaxWidth(windowWidth, compact) {
  if (!compact || windowWidth < TABLET_COMPACT_MIN_WIDTH) return undefined;
  return Math.min(720, Math.max(480, windowWidth - 64));
}

/**
 * @param {object} props
 * @param {boolean} props.compact
 * @returns {import("react").ReactElement}
 */
function WishlistBanner({ compact }) {
  return (
    <View className={compact ? "px-5 pb-2 pt-4" : "bg-transparent px-6 py-5"}>
      <View className="gap-1">
        <Text className={`font-bold text-neutral-900 ${compact ? "text-[22px]" : "text-[26px]"}`}>
          Your Wishlist
        </Text>
        <Text className="text-[13px] leading-5 text-neutral-400">
          Profiles you saved. Remove one, or check out the whole list.
        </Text>
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {boolean} props.compact
 * @param {boolean} props.isLoading
 * @param {string|null} props.loadError
 * @param {() => void} props.onRetry
 * @param {import("../../api/wishlist.api").WishlistItem[]} props.items
 * @param {string|null} props.busyItemId
 * @param {(item: import("../../api/wishlist.api").WishlistItem) => void} props.onRemove
 * @param {(item: import("../../api/wishlist.api").WishlistItem) => void} [props.onView]
 * @param {Record<string, string>} [props.photos] bodyguard id to photo URL
 * @param {(() => void)|null} [props.onCheckoutAll]
 * @param {boolean} [props.checkoutAllBusy]
 * @param {boolean} [props.isLoggedIn]
 * @param {number|null} [props.advancePercentage] Utility `booking_percentage`.
 * @param {string|null} [props.advanceRateError]
 * @returns {import("react").ReactElement}
 */
export default function WishlistLayout({
  compact,
  isLoading,
  loadError,
  onRetry,
  items,
  busyItemId,
  onRemove,
  onView = null,
  photos = {},
  onCheckoutAll = null,
  checkoutAllBusy = false,
  isLoggedIn = false,
  advancePercentage = null,
  advanceRateError = null,
}) {
  const { width: windowWidth } = useWindowDimensions();
  const columnMaxWidth = compactColumnMaxWidth(windowWidth, compact);
  const empty = !isLoading && !loadError && items.length === 0;
  const hasItems = !isLoading && !loadError && items.length > 0;
  const totals = wishlistTotals(items, advancePercentage);
  const rateReady = advancePercentage != null;
  const hasPayableGross = items.some((item) => {
    const gross = wishlistLineGst(item, advancePercentage)?.gross;
    return typeof gross === "number" && gross > 0;
  });
  const canCheckoutAll = hasItems && hasPayableGross && Boolean(onCheckoutAll);
  const actionsBusy = Boolean(busyItemId) || checkoutAllBusy;
  const cardRadius = compact ? 0 : 28;
  const [checkoutBarHeight, setCheckoutBarHeight] = useState(96);
  const payableItems = items.filter(
    (item) => wishlistCheckoutAmount(item, advancePercentage) != null,
  );
  const payableCount = rateReady ? payableItems.length : items.filter((item) => {
    const gross = wishlistLineGst(item)?.gross;
    return typeof gross === "number" && gross > 0;
  }).length;
  let bookingAdvance = 0;
  const productRows = [];
  const taxRows = [];
  for (const item of payableItems) {
    const charge = wishlistLineGst(item, advancePercentage);
    if (!charge || charge.taxable == null) continue;
    productRows.push({
      label: wishlistItemTitle(item),
      value: formatBookingAmount(charge.gross),
    });
    bookingAdvance += charge.taxable;
    if (charge.gstAmount > 0 && charge.label) {
      taxRows.push({
        label: `${wishlistItemTitle(item)} · ${charge.label}`,
        value: formatBookingAmount(charge.gstAmount),
        tone: "tax",
      });
    }
  }
  const chargeRows = rateReady
    ? [
        ...productRows,
        {
          label: `Booking charges (${advancePercentage}%)`,
          value: formatBookingAmount(bookingAdvance),
        },
        ...taxRows,
      ]
    : [];
  const itemCaption =
    payableCount === items.length
      ? `${payableCount} ${payableCount === 1 ? "item" : "items"}`
      : `${payableCount} of ${items.length} items`;
  const payableCaption = rateReady ? `${itemCaption} · ${advancePercentage}%` : itemCaption;

  const banner = (
    <WishlistBanner compact={compact} />
  );

  const checkout = canCheckoutAll ? (
    <WishlistCheckoutBar
      compact={compact}
      rows={chargeRows}
      payable={rateReady ? formatBookingAmount(totals.amount) : "—"}
      caption={payableCaption}
      note={
        advanceRateError
          ? advanceRateError
          : totals.hasUnpriced
            ? "Items that cannot be paid online stay on your wishlist."
            : null
      }
      canPay={rateReady && totals.amount > 0}
      busy={actionsBusy}
      checkingOut={checkoutAllBusy}
      onCheckout={onCheckoutAll}
      onHeight={setCheckoutBarHeight}
    />
  ) : null;

  const statusBody = (
    <View>
      {!isLoggedIn ? (
        <LoginRequiredPrompt
          compact={compact}
          title="Sign in to view your wishlist"
          message="Profiles you add to your wishlist appear here after you sign in."
        />
      ) : null}

      {isLoggedIn && isLoading ? (
        <View className="items-center py-16">
          <BubbleBufferLoader />
          <Text className="mt-3 text-sm text-neutral-400">Loading wishlist…</Text>
        </View>
      ) : null}

      {isLoggedIn && loadError ? (
        <View className="items-center px-6 py-10">
          <Text className="text-center text-sm text-neutral-500">{loadError}</Text>
          <Pressable onPress={onRetry} className="mt-4 self-center active:opacity-80">
            <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {isLoggedIn && empty ? (
        <View className="items-center px-6 py-12">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
            <Ionicons name="heart-outline" size={28} color="#171717" />
          </View>
          <Text className="mt-4 text-base font-bold text-neutral-900">
            Your wishlist is empty
          </Text>
          <Text className="mt-2 text-center text-sm text-neutral-400">
            Save a profile from its page to see it here.
          </Text>
        </View>
      ) : null}
    </View>
  );

  const checkoutLayer = checkout;

  if (compact) {
    return (
      <View className="min-h-0 min-w-0 w-full flex-1">
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: canCheckoutAll ? checkoutBarHeight + 16 : 24 }}
        >
          <View
            style={
              columnMaxWidth
                ? { width: "100%", maxWidth: columnMaxWidth, alignSelf: "center" }
                : undefined
            }
          >
            {banner}

            {hasItems ? (
              <View className={`items-center pt-3 ${columnMaxWidth ? "gap-4 px-1" : "gap-3 px-6"}`}>
                {items.map((item) => (
                  <WishlistMobileCard
                    key={item.id}
                    item={item}
                    fill={Boolean(columnMaxWidth)}
                    busy={actionsBusy}
                    photoUrl={photos[wishlistBodyguardId(item)] ?? ""}
                    onView={onView ? () => onView(item) : null}
                    onRemove={() => onRemove(item)}
                    advancePercentage={advancePercentage}
                  />
                ))}
              </View>
            ) : (
              <View className="px-4 pt-4">{statusBody}</View>
            )}
          </View>
        </ScrollView>
        {checkoutLayer}
      </View>
    );
  }

  return (
    <View className="min-h-0 min-w-0 w-full flex-1">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: canCheckoutAll ? checkoutBarHeight + 24 : 24 }}
      >
        {banner}
        <View
          className="overflow-hidden bg-white"
          style={[CARD_SHADOW, { borderRadius: cardRadius }]}
        >
          {hasItems ? (
            <WishlistWideTable
              items={items}
              busyItemId={actionsBusy ? busyItemId ?? "all" : null}
              photos={photos}
              onView={onView}
              onRemove={onRemove}
              advancePercentage={advancePercentage}
            />
          ) : (
            statusBody
          )}
        </View>
      </ScrollView>
      {checkoutLayer}
    </View>
  );
}
