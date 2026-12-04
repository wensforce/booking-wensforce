import { Ionicons } from "@expo/vector-icons";
import { Image, View } from "react-native";

/**
 * Square profile photo on a wishlist row. Falls back to a person mark.
 *
 * @param {object} [props]
 * @param {number} [props.size=36]
 * @param {string} [props.photoUrl]
 * @returns {import("react").ReactElement}
 */
export default function WishlistAvatar({ size = 36, photoUrl = "" }) {
  const uri = typeof photoUrl === "string" ? photoUrl.trim() : "";

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-xl bg-neutral-100"
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons name="person" size={Math.round(size * 0.46)} color="#A3A3A3" />
      )}
    </View>
  );
}
