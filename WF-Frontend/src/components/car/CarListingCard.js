import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

/**
 * @param {string} value
 * @returns {string}
 */
function label(value) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * @param {number|null|undefined} price
 * @returns {string|null}
 */
function formatPrice(price) {
  if (typeof price !== "number") return null;
  return `₹${price.toLocaleString("en-IN")} / day`;
}

/**
 * Unlocked car row — photo and details, no lock or credit.
 *
 * @param {object} props
 * @param {import("../../api/car.api").CarListing} props.car
 * @param {() => void} props.onView
 * @param {() => void} [props.onBook]
 * @param {"row"|"tile"} [props.variant] - both stack photo above details; tile is the smaller wide-grid cell
 * @returns {import("react").ReactElement}
 */
export default function CarListingCard({ car, onView, onBook, variant = "row" }) {
  const title = car.car_name?.trim() || "Car";
  const meta = [car.brand_name, car.car_model, car.year_of_manufacture]
    .filter((part) => part !== null && part !== undefined && String(part).trim())
    .join(" · ");
  const specs = [
    car.fuel_type ? label(car.fuel_type) : null,
    car.transmission ? label(car.transmission) : null,
    car.seating_capacity ? `${car.seating_capacity} seats` : null,
  ].filter(Boolean);
  const place = [car.city, car.state].filter(Boolean).join(", ");
  const price = formatPrice(car.selling_price);
  const isTile = variant === "tile";

  return (
    <View className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${title}`}
        onPress={onView}
        className="active:opacity-90"
      >
        <View
          className={`relative w-full overflow-hidden bg-black ${isTile ? "h-28" : "h-44"}`}
        >
          {car.photo_url ? (
            <Image
              source={{ uri: car.photo_url }}
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }}
              contentFit="contain"
              contentPosition="center"
              cachePolicy="memory-disk"
            />
          ) : null}
        </View>
        <View className={`min-w-0 flex-1 justify-between gap-2 ${isTile ? "px-2.5 py-2.5" : "px-3 py-3"}`}>
          <View className="gap-1">
            <Text
              className={`font-bold text-neutral-900 ${isTile ? "text-sm" : "text-base"}`}
              numberOfLines={1}
            >
              {title}
            </Text>
            {meta ? (
              <Text
                className={isTile ? "text-xs text-neutral-500" : "text-sm text-neutral-500"}
                numberOfLines={1}
              >
                {meta}
              </Text>
            ) : null}
            {specs.length > 0 ? (
              <Text
                className={isTile ? "text-xs text-neutral-700" : "text-sm text-neutral-700"}
                numberOfLines={2}
              >
                {specs.join(" · ")}
              </Text>
            ) : null}
            {place ? (
              <Text
                className={isTile ? "text-xs text-neutral-500" : "text-sm text-neutral-500"}
                numberOfLines={1}
              >
                {place}
              </Text>
            ) : null}
          </View>
          <Text
            className={`pr-20 font-semibold text-primary ${isTile ? "text-xs" : "text-sm"}`}
            numberOfLines={1}
          >
            {price || "Price on request"}
          </Text>
        </View>
      </Pressable>
      <View
        className={`absolute ${isTile ? "bottom-2.5 right-2.5" : "bottom-3 right-3"}`}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Book ${title}`}
          onPress={onBook}
          className="rounded-md bg-primary px-2.5 py-1 active:opacity-80"
        >
          <Text className="text-xs font-semibold text-neutral-900">Book now</Text>
        </Pressable>
      </View>
    </View>
  );
}
