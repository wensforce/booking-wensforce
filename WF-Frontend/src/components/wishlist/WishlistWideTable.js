import { Pressable, Text, View } from "react-native";
import { formatBookingAmount, formatBookingWhen } from "../../lib/bookingDisplay";
import {
  wishlistBodyguardId,
  wishlistItemPackage,
  wishlistItemSubtitle,
  wishlistItemTitle,
  wishlistLineGst,
} from "../../lib/wishlistDisplay";
import WishlistAvatar from "./WishlistAvatar";

const COLUMNS = [
  { key: "item", label: "Item", flex: 2.2 },
  { key: "package", label: "Package", flex: 0.9 },
  { key: "schedule", label: "Schedule", flex: 1.7 },
  { key: "location", label: "Location", flex: 1 },
  { key: "price", label: "Price", flex: 0.8 },
  { key: "total", label: "Total", flex: 0.8 },
  { key: "added", label: "Added At", flex: 1.1 },
  { key: "action", label: "Action", flex: 1.2 },
];

const REMOVE_COLOR = "#C8960A";

/**
 * @param {object} props
 * @param {import("../../api/wishlist.api").WishlistItem[]} props.items
 * @param {string|null} props.busyItemId
 * @param {(item: import("../../api/wishlist.api").WishlistItem) => void} props.onRemove
 * @param {Record<string, string>} [props.photos] bodyguard id to photo URL
 * @param {(item: import("../../api/wishlist.api").WishlistItem) => void} [props.onView]
 * @param {number|null} [props.advancePercentage]
 * @returns {import("react").ReactElement}
 */
export default function WishlistWideTable({
  items,
  busyItemId,
  onRemove,
  photos = {},
  onView = null,
  advancePercentage = null,
}) {
  return (
    <View className="bg-white">
      <View className="flex-row items-center px-6 py-3.5">
        {COLUMNS.map((col) => (
          <View key={col.key} style={{ flex: col.flex, paddingRight: 12 }}>
            <Text className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              {col.label}
            </Text>
          </View>
        ))}
      </View>

      {items.map((item, index) => {
        const added = formatBookingWhen(item.created_at);
        const start = formatBookingWhen(item.booking_start);
        const end = formatBookingWhen(item.booking_end);
        const busy = busyItemId === item.id || busyItemId === "all";
        const gst = wishlistLineGst(item, advancePercentage);
        const canView = Boolean(onView) && Boolean(wishlistBodyguardId(item));

        return (
          <View
            key={item.id}
            className={`flex-row items-center px-6 py-4 ${busy ? "opacity-60" : ""}`}
            style={{
              borderTopWidth: 1,
              borderTopColor: "#F3F4F6",
            }}
          >
            <View
              className="flex-row items-center gap-3"
              style={{ flex: 2.2, paddingRight: 12 }}
            >
              <WishlistAvatar photoUrl={photos[wishlistBodyguardId(item)] ?? ""} />
              <View className="min-w-0 flex-1">
                <Text
                  className="text-[13px] font-semibold text-neutral-900"
                  numberOfLines={1}
                >
                  {wishlistItemTitle(item)}
                </Text>
                <Text className="mt-0.5 text-[11px] text-neutral-400" numberOfLines={1}>
                  {wishlistItemSubtitle(item)}
                </Text>
              </View>
            </View>
            <View style={{ flex: 0.9, paddingRight: 12 }}>
              <Text className="text-[13px] text-neutral-800">
                {wishlistItemPackage(item)}
              </Text>
            </View>
            <View style={{ flex: 1.7, paddingRight: 12 }}>
              <Text className="text-[13px] text-neutral-800" numberOfLines={1}>
                {start.combined}
              </Text>
              <Text className="mt-0.5 text-[12px] text-neutral-400" numberOfLines={1}>
                to {end.combined}
              </Text>
            </View>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text className="text-[13px] text-neutral-800" numberOfLines={2}>
                {item.location || "—"}
              </Text>
            </View>
            <View style={{ flex: 0.8, paddingRight: 12 }}>
              <Text className="text-[13px] text-neutral-800">
                {formatBookingAmount(item.unit_price)}
              </Text>
            </View>
            <View style={{ flex: 0.8, paddingRight: 12 }}>
              <Text className="text-[13px] font-bold text-neutral-900">
                {formatBookingAmount(gst?.total ?? gst?.gross)}
              </Text>
              {gst && gst.gstAmount > 0 ? (
                <Text className="mt-0.5 text-[11px] text-neutral-400" numberOfLines={2}>
                  {gst.label}
                </Text>
              ) : null}
            </View>
            <View style={{ flex: 1.1, paddingRight: 12 }}>
              <Text className="text-[13px] text-neutral-800">{added.date}</Text>
              {added.time ? (
                <Text className="mt-0.5 text-[12px] text-neutral-400">{added.time}</Text>
              ) : null}
            </View>
            <View className="flex-row items-center gap-3" style={{ flex: 1.2, paddingRight: 12 }}>
              {canView ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View ${wishlistItemTitle(item)}`}
                  disabled={busy}
                  onPress={() => onView(item)}
                  className="active:opacity-70"
                >
                  <Text className="text-[13px] font-semibold text-neutral-900">View</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove from wishlist"
                disabled={busy}
                onPress={() => onRemove(item)}
                className="active:opacity-70"
              >
                <Text className="text-[13px] font-semibold" style={{ color: REMOVE_COLOR }}>
                  Remove
                </Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}
