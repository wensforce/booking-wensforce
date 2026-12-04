import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { gstLabel, readGst } from "../../lib/gst";
import { nestedHomeStickyFooterScrollPadding } from "../../lib/homeFlowChrome";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import Toast from "../../lib/toast";
import ProfilePhotoPreviewModal from "../profile/ProfilePhotoPreviewModal";
import CarListingCard from "./CarListingCard";

const PAGE_BG = "#FFFFFF";
const STAGE_BG = "#EFEFEF";
const COMPACT_HERO_HEIGHT = 420;

const photoStyles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
  heroLayer: { ...StyleSheet.absoluteFillObject },
  profilePhoto: {
    width: "100%",
    height: "100%",
  },
  compactHero: { width: "100%", height: COMPACT_HERO_HEIGHT },
  wideHero: { flex: 1, width: "100%", minHeight: 460 },
  widePhotoColumn: {
    width: "44%",
    maxWidth: 520,
    minWidth: 0,
    alignSelf: "stretch",
    paddingVertical: 12,
  },
  heroPhotoInset: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    bottom: 88,
    alignItems: "center",
    justifyContent: "center",
  },
});

/**
 * @param {string} value
 * @returns {string}
 */
function label(value) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * @param {number|null|undefined} price
 * @returns {string|null}
 */
function formatRate(price) {
  if (typeof price !== "number") return null;
  return `₹${price.toLocaleString("en-IN")} / day`;
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 */
function StatCard({ label: statLabel, value }) {
  return (
    <View className="flex-1 items-center rounded-xl border border-neutral-200 bg-[#FFFFFF] px-1 py-2.5">
      <Text className="text-base font-bold text-primary" numberOfLines={1}>
        {value}
      </Text>
      <Text className="mt-0.5 text-[9px] font-bold tracking-wider text-muted">
        {statLabel}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.label
 */
function InfoChip({ icon, label: chipLabel }) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FFFFFF] px-2.5 py-1">
      <Ionicons name={icon} size={12} color="#9CA3AF" />
      <Text className="text-[10px] font-semibold uppercase tracking-wide text-foreground">
        {chipLabel}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {{ label: string, icon: keyof typeof Ionicons.glyphMap, value: string }} props.field
 */
/**
 * Horizontal pager for the studio photo. A short tap opens the preview; a sideways drag changes the photo.
 *
 * @param {object} props
 * @param {string[]} props.photos
 * @param {number} props.index
 * @param {(index: number) => void} props.onIndexChange
 * @param {(uri: string) => void} props.onOpen
 */
function CarPhotoPager({ photos, index, onIndexChange, onOpen }) {
  const pagerRef = useRef(/** @type {ScrollView|null} */ (null));
  const indexRef = useRef(index);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  indexRef.current = index;

  useEffect(() => {
    if (!pageSize.width) return;
    pagerRef.current?.scrollTo({ x: index * pageSize.width, animated: false });
  }, [index, pageSize.width]);

  /**
   * @param {number} offsetX
   */
  const settle = (offsetX) => {
    if (!pageSize.width) return;
    const next = Math.max(
      0,
      Math.min(photos.length - 1, Math.round(offsetX / pageSize.width)),
    );
    if (next !== indexRef.current) onIndexChange(next);
  };

  return (
    <View
      style={photoStyles.heroPhotoInset}
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        const nextHeight = Math.round(event.nativeEvent.layout.height);
        if (
          nextWidth > 0 &&
          nextHeight > 0 &&
          (nextWidth !== pageSize.width || nextHeight !== pageSize.height)
        ) {
          setPageSize({ width: nextWidth, height: nextHeight });
        }
      }}
    >
      {pageSize.width > 0 ? (
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          scrollEnabled={photos.length > 1}
          bounces={photos.length > 1}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={pageSize.width}
          snapToAlignment="start"
          disableIntervalMomentum
          nestedScrollEnabled
          onMomentumScrollEnd={(event) => settle(event.nativeEvent.contentOffset.x)}
          onScrollEndDrag={(event) => settle(event.nativeEvent.contentOffset.x)}
          style={{ width: pageSize.width, height: pageSize.height }}
        >
          {photos.map((url, photoNumber) => (
            <Pressable
              key={`${photoNumber}-${url}`}
              accessibilityRole="button"
              accessibilityLabel="View car photo"
              onPress={() => onOpen(url)}
              style={{
                width: pageSize.width,
                height: pageSize.height,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Image
                source={{ uri: url }}
                style={photoStyles.profilePhoto}
                contentFit="contain"
                contentPosition="center"
              />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function AboutFieldRow({ field }) {
  return (
    <View className="gap-2 border-b border-neutral-200 py-3">
      <View className="flex-row items-center gap-2">
        <Ionicons name={field.icon} size={15} color="#F5B400" />
        <Text className="text-[11px] font-bold uppercase tracking-wider text-muted">
          {field.label}
        </Text>
      </View>
      <View className="self-start rounded-lg border border-primary/40 bg-[#FFFFFF] px-3 py-1.5">
        <Text className="text-sm font-bold text-primary">{field.value}</Text>
      </View>
    </View>
  );
}

/**
 * Car detail: photo, details, packages, then other cars from the same listing.
 *
 * @param {object} props
 * @param {import("../../api/car.api").CarListing} props.car
 * @param {() => void} [props.onBook]
 * @param {string} [props.bookLabel]
 * @param {() => void} [props.onAddToWishlist]
 * @param {boolean} [props.inWishlist]
 * @param {boolean} [props.wishlistBusy]
 * @param {import("../../api/car.api").CarListing[]} [props.relatedCars]
 * @param {(car: import("../../api/car.api").CarListing) => void} [props.onOpenRelated]
 * @param {(car: import("../../api/car.api").CarListing) => void} [props.onBookRelated]
 * @param {boolean} [props.showGst] - admin profile view shows the stored GST choice
 * @returns {import("react").ReactElement}
 */
export default function CarProfileView({
  car,
  onBook,
  bookLabel = "Book Now",
  onAddToWishlist,
  inWishlist = false,
  wishlistBusy = false,
  relatedCars = [],
  onOpenRelated,
  onBookRelated,
  showGst = false,
}) {
  const isWideLayout = useIsWideAppLayout();
  const scrollBottomPadding = nestedHomeStickyFooterScrollPadding(56);
  const wideScrollBottomPadding = nestedHomeStickyFooterScrollPadding(12);
  const [previewUri, setPreviewUri] = useState(/** @type {string|null} */ (null));
  const [photoIndex, setPhotoIndex] = useState(0);

  const name = car.car_name?.trim() || "Car";
  const rate = formatRate(car.selling_price);
  const taxLabel = showGst ? gstLabel(readGst(car)) : "";
  const location = [car.city, car.state].filter(Boolean).join(", ");
  const photos = useMemo(() => {
    const gallery = Array.isArray(car.images) ? car.images : [];
    return [car.photo_url, ...gallery].filter(
      (url) => typeof url === "string" && url.trim(),
    );
  }, [car.images, car.photo_url]);
  const activePhotoIndex =
    photos.length === 0 ? 0 : Math.min(photoIndex, photos.length - 1);

  useEffect(() => {
    setPhotoIndex(0);
  }, [car.id]);

  const aboutFields = [
    car.brand_name ? { label: "Brand", icon: "pricetag-outline", value: car.brand_name } : null,
    car.car_model ? { label: "Model", icon: "car-outline", value: car.car_model } : null,
    car.transmission
      ? { label: "Transmission", icon: "settings-outline", value: label(car.transmission) }
      : null,
    car.category
      ? { label: "Category", icon: "grid-outline", value: label(car.category) }
      : null,
    car.sub_category
      ? { label: "Type", icon: "layers-outline", value: label(car.sub_category) }
      : null,
    car.vendor_name
      ? { label: "Vendor", icon: "business-outline", value: car.vendor_name }
      : null,
  ].filter(Boolean);

  const handleShare = async () => {
    try {
      await Share.share({ message: `${name} — View on WENS FORCE.` });
    } catch {
      Toast.show({ type: "error", text1: "Could not share" });
    }
  };

  /**
   * @param {boolean} wideColumn
   */
  const renderHero = (wideColumn) => (
    <View>
      <View
        className="relative overflow-hidden rounded-3xl"
        style={[
          { backgroundColor: STAGE_BG },
          wideColumn ? photoStyles.wideHero : photoStyles.compactHero,
        ]}
      >
        {photos.length > 0 ? (
          <CarPhotoPager
            photos={photos}
            index={activePhotoIndex}
            onIndexChange={setPhotoIndex}
            onOpen={setPreviewUri}
          />
        ) : (
          <View style={photoStyles.heroLayer} className="items-center justify-center">
            <Ionicons name="car-sport-outline" size={64} color="#9CA3AF" />
          </View>
        )}

        

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share car"
          onPress={() => void handleShare()}
          className="absolute right-3 top-3 z-10 h-9 w-9 items-center justify-center rounded-full bg-black/45 active:opacity-80"
        >
          <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
        </Pressable>

        {photos.length > 0 ? (
          <View className="absolute bottom-0 left-0 right-0 z-10 bg-black/95 px-3 py-3">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "center",
                gap: 12,
              }}
            >
              {photos.map((url, index) => {
                const selected = index === activePhotoIndex;
                return (
                  <Pressable
                    key={`${index}-${url}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Photo ${index + 1}`}
                    accessibilityState={{ selected }}
                    onPress={() => setPhotoIndex(index)}
                    className="h-14 w-14 overflow-hidden rounded-full active:opacity-90"
                    style={{
                      borderWidth: 2,
                      borderColor: selected ? "#F5B400" : "transparent",
                    }}
                  >
                    <Image
                      source={{ uri: url }}
                      style={{ width: "100%", height: "100%" }}
                      contentFit="cover"
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </View>
  );

  const titleSection = (
    <>
      <Text
        className={`font-bold tracking-wide text-foreground ${
          isWideLayout ? "text-2xl" : "text-xl"
        }`}
      >
        {name.toUpperCase()}
      </Text>
      <View className={`flex-row flex-wrap gap-2 ${isWideLayout ? "mt-2.5" : "mt-2"}`}>
        {car.year_of_manufacture ? (
          <InfoChip icon="calendar-outline" label={String(car.year_of_manufacture)} />
        ) : null}
        {car.seating_capacity ? (
          <InfoChip icon="people-outline" label={`${car.seating_capacity} seats`} />
        ) : null}
        {location ? <InfoChip icon="location-outline" label={location} /> : null}
      </View>
    </>
  );

  const details = (
    <View className="mt-3 gap-3">
      <View className="flex-row items-center gap-2 self-start rounded-full border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-1.5">
        <Ionicons name="checkmark-circle-outline" size={12} color="#22C55E" />
        <Text className="text-[10px] font-bold uppercase tracking-wide text-[#22C55E]">
          Available
        </Text>
      </View>

      <View className="flex-row gap-2">
        <StatCard label="YEAR" value={car.year_of_manufacture ? String(car.year_of_manufacture) : "—"} />
        <StatCard label="SEATS" value={car.seating_capacity ? String(car.seating_capacity) : "—"} />
        <StatCard label="FUEL" value={car.fuel_type ? label(car.fuel_type) : "—"} />
      </View>

      <View className="relative overflow-hidden rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
        <Ionicons
          name="car-sport-outline"
          size={40}
          color="rgba(245, 180, 0, 0.12)"
          style={{ position: "absolute", right: 8, top: 8 }}
        />
        <View className="mb-2 flex-row items-center gap-2">
          <Ionicons name="document-text-outline" size={16} color="#F5B400" />
          <Text className="text-sm font-bold text-foreground">About</Text>
        </View>
        <Text className="text-xs leading-5 text-muted">
          {`${name}${car.brand_name ? ` by ${car.brand_name}` : ""} is available with a chauffeur for city travel.`}
        </Text>
        {aboutFields.length > 0 ? (
          <View className="mt-4 rounded-xl border border-neutral-200 bg-[#FFFFFF] px-3">
            {aboutFields.map((field) => (
              <AboutFieldRow key={field.label} field={field} />
            ))}
          </View>
        ) : null}
      </View>

      <View className="rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
        <Text className="text-sm font-bold text-foreground">Service type</Text>
        <Text className="mt-1 text-xs text-muted">
          {[car.category, car.sub_category].filter(Boolean).map(label).join(" · ") ||
            "Chauffeur-driven car"}
        </Text>
      </View>
      {rate ? (
        <View className="rounded-xl border border-primary/30 bg-[#FFFFFF] p-3">
          <Text className="text-[10px] font-bold tracking-wider text-muted">
            STANDARD RATE
          </Text>
          <Text className="mt-1 text-xl font-bold text-primary">{rate}</Text>
          {taxLabel ? (
            <Text className="mt-1 text-xs text-muted">{taxLabel}</Text>
          ) : null}
        </View>
      ) : null}
      <View className="rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
        <Text className="text-sm font-bold text-foreground">Daily hire</Text>
        <Text className="mt-1 text-xs leading-5 text-muted">
          Priced per day for 8 hours and 80 km. Extra hours and distance are confirmed at booking.
        </Text>
      </View>

      {relatedCars.length > 0 ? (
        <View className="mt-2">
          <Text className="text-sm font-bold text-foreground">Other cars</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12, paddingTop: 12, paddingRight: 4 }}
          >
            {relatedCars.map((item) => (
              <View key={item.id} style={{ width: 220 }}>
                <CarListingCard
                  car={item}
                  variant="tile"
                  onView={() => onOpenRelated?.(item)}
                  onBook={() => onBookRelated?.(item)}
                />
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  const bookingFooter = (
    <View
      className={`flex-row items-center gap-3 border-t border-neutral-200 bg-[#FFFFFF] py-3 ${
        isWideLayout ? "px-0" : "px-3"
      }`}
      style={{ backgroundColor: PAGE_BG }}
    >
      <View className="min-w-0 flex-1">
        <Text className="text-[9px] font-bold tracking-wider text-muted">STANDARD RATE</Text>
        <Text className="mt-0.5 text-lg font-bold text-primary" numberOfLines={1}>
          {rate ?? "On request"}
        </Text>
        {taxLabel ? (
          <Text className="mt-0.5 text-[11px] text-muted" numberOfLines={1}>
            {taxLabel}
          </Text>
        ) : null}
      </View>
      {onAddToWishlist ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          disabled={wishlistBusy}
          onPress={onAddToWishlist}
          className={`flex-row items-center gap-1.5 rounded-xl border px-4 py-2.5 active:opacity-80 ${
            inWishlist ? "border-neutral-300 bg-neutral-100" : "border-primary"
          } ${wishlistBusy ? "opacity-60" : ""}`}
        >
          <Ionicons
            name={inWishlist ? "heart" : "heart-outline"}
            size={16}
            color={inWishlist ? "#DC2626" : "#F5B400"}
          />
          <Text className={`text-sm font-bold ${inWishlist ? "text-neutral-800" : "text-primary"}`}>
            {wishlistBusy ? "Updating…" : inWishlist ? "Saved" : "Wishlist"}
          </Text>
        </Pressable>
      ) : null}
      {bookLabel === "Edit" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit car"
          onPress={onBook}
          className="h-10 w-10 items-center justify-center rounded-full bg-neutral-100 active:opacity-80"
        >
          <Ionicons name="create-outline" size={18} color="#171717" />
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={bookLabel}
          onPress={onBook}
          className="rounded-xl bg-primary px-6 py-2.5 active:opacity-90"
        >
          <Text className="text-sm font-bold text-black">{bookLabel}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View className="min-h-0 min-w-0 w-full flex-1 bg-[#FFFFFF]" style={{ backgroundColor: PAGE_BG }}>
      {isWideLayout ? (
        <View className="min-h-0 min-w-0 w-full flex-1 flex-row gap-4">
          <View style={photoStyles.widePhotoColumn} className="min-h-0 py-0">
            {renderHero(true)}
          </View>
          <View className="min-h-0 min-w-0 flex-1">
            <ScrollView
              className="flex-1 bg-[#FFFFFF]"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: wideScrollBottomPadding,
                backgroundColor: PAGE_BG,
                flexGrow: 1,
              }}
            >
              {titleSection}
              {details}
            </ScrollView>
            {bookingFooter}
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1 bg-[#FFFFFF]"
            directionalLockEnabled
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: 12,
              paddingBottom: scrollBottomPadding,
              backgroundColor: PAGE_BG,
            }}
          >
            <View className="px-3">
              <View className="my-3">{renderHero(false)}</View>
              {titleSection}
              {details}
            </View>
          </ScrollView>
          {bookingFooter}
        </>
      )}

      <ProfilePhotoPreviewModal
        visible={previewUri !== null}
        uri={previewUri}
        title={name}
        onClose={() => setPreviewUri(null)}
      />
    </View>
  );
}
