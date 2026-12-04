import { Pressable, Text, View } from "react-native";
import { CARD_SHADOW, formatBookingAmount, formatBookingWhen } from "../../lib/bookingDisplay";
import {
  wishlistBodyguardId,
  wishlistItemPackage,
  wishlistItemSubtitle,
  wishlistItemTitle,
  wishlistLineGst,
  wishlistLineTotal,
} from "../../lib/wishlistDisplay";
import WishlistAvatar from "./WishlistAvatar";

const REMOVE_COLOR = "#C8960A";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
function LabeledRow({ label, children }) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-1.5">
      <Text className="shrink-0 text-[13px] text-neutral-400">{label}</Text>
      <View className="min-w-0 flex-1 items-end">{children}</View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {import("../../api/wishlist.api").WishlistItem} props.item
 * @param {boolean} props.busy
 * @param {boolean} [props.fill] - stretch to the parent column (tablet compact)
 * @param {() => void} props.onRemove
 * @param {string} [props.photoUrl]
 * @param {(() => void)|null} [props.onView]
 * @param {number|null} [props.advancePercentage]
 * @returns {import("react").ReactElement}
 */
export default function WishlistMobileCard({
  item,
  busy,
  fill = false,
  onRemove,
  photoUrl = "",
  onView = null,
  advancePercentage = null,
}) {
  const total = wishlistLineTotal(item);
  const gst = wishlistLineGst(item, advancePercentage);
  const start = formatBookingWhen(item.booking_start);
  const end = formatBookingWhen(item.booking_end);
  const canView = Boolean(onView) && Boolean(wishlistBodyguardId(item));

  return (
    <Pressable
      accessibilityRole={canView ? "button" : "none"}
      accessibilityLabel={canView ? `View ${wishlistItemTitle(item)}` : undefined}
      disabled={!canView}
      onPress={canView ? onView : undefined}
      className={`w-full rounded-2xl bg-white px-4 py-4 ${fill ? "" : "max-w-[340px]"} ${
        busy ? "opacity-60" : ""
      }`}
      style={CARD_SHADOW}
    >
      <View className="flex-row items-center gap-3">
        <WishlistAvatar size={48} photoUrl={photoUrl} />
        <View className="min-w-0 flex-1">
          <Text className="text-[15px] font-semibold text-neutral-900" numberOfLines={1}>
            {wishlistItemTitle(item)}
          </Text>
          <Text className="mt-0.5 text-[12px] leading-4 text-neutral-400" numberOfLines={2}>
            {wishlistItemSubtitle(item)}
          </Text>
        </View>
      </View>

      <View className="mt-3">
        <LabeledRow label="Package">
          <Text className="text-[13px] font-medium text-neutral-900">
            {wishlistItemPackage(item)}
          </Text>
        </LabeledRow>
        <LabeledRow label="Schedule">
          <Text className="text-right text-[13px] font-medium text-neutral-900">
            {start.combined}
          </Text>
          <Text className="mt-0.5 text-right text-[12px] text-neutral-400">
            to {end.combined}
          </Text>
        </LabeledRow>
        <LabeledRow label="Location">
          <Text className="text-[13px] font-medium text-neutral-900" numberOfLines={1}>
            {item.location || "—"}
          </Text>
        </LabeledRow>
        {gst && gst.gstAmount > 0 ? (
          <LabeledRow label={gst.label}>
            <Text className="text-[13px] font-medium text-neutral-900">
              {formatBookingAmount(gst.gstAmount)}
            </Text>
          </LabeledRow>
        ) : null}
      </View>

      <View className="mt-3 flex-row items-center justify-between border-t border-neutral-100 pt-3">
        <Text className="text-[15px] font-bold text-neutral-900">
          {formatBookingAmount(gst?.total ?? total)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove from wishlist"
          disabled={busy}
          onPress={() => onRemove()}
          hitSlop={8}
          className="active:opacity-70"
        >
          <Text className="text-[14px] font-semibold" style={{ color: REMOVE_COLOR }}>
            Remove
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}
