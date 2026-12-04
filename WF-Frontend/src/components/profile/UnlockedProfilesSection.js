import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { getUnblurredBodyguardPhotoUrl } from "../../api/s3.api";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";

const ACCENT = "#E5AF25";

/**
 * @param {{ photoKey: unknown, name: string }} props
 */
function UnlockedProfileAvatar({ photoKey, name }) {
  const [photoUrl, setPhotoUrl] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPhoto() {
      try {
        const url = await getUnblurredBodyguardPhotoUrl(photoKey);
        if (!cancelled) setPhotoUrl(url);
      } catch {
        if (!cancelled) setPhotoUrl(null);
      }
    }

    void loadPhoto();
    return () => {
      cancelled = true;
    };
  }, [photoKey]);

  if (!photoUrl) {
    return (
      <View className="h-14 w-14 items-center justify-center rounded-full bg-white">
        <Ionicons name="person-outline" size={22} color={ACCENT} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: photoUrl }}
      className="h-14 w-14 rounded-full bg-neutral-200"
      accessibilityLabel={`${name} photo`}
    />
  );
}

/**
 * Horizontal product switcher + unlocked profile cards for the signed-in profile tab.
 *
 * @param {object} props
 * @param {boolean} [props.compact=false]
 * @param {{ id?: string; slug?: string; name?: string }[]} props.products
 * @param {string} props.selectedProductId
 * @param {(productId: string) => void} props.onSelectProduct
 * @param {import("../../api/bodyguard.api").UnlockedBodyguardProfile[]} props.profiles
 * @param {boolean} props.isLoading
 * @param {string|null} props.loadError
 * @param {() => void} props.onRetry
 * @param {(profile: import("../../api/bodyguard.api").UnlockedBodyguardProfile) => void} props.onOpenProfile
 * @param {(profile: import("../../api/bodyguard.api").UnlockedBodyguardProfile) => string} props.getLocationLabel
 * @param {boolean} props.hasEntityType
 * @returns {import("react").ReactElement}
 */
export default function UnlockedProfilesSection({
  compact = false,
  products,
  selectedProductId,
  onSelectProduct,
  profiles,
  isLoading,
  loadError,
  onRetry,
  onOpenProfile,
  getLocationLabel,
  hasEntityType,
}) {
  return (
    <View
      className={`overflow-visible bg-white ${
        compact ? "rounded-[24px] px-3 py-3" : "rounded-[28px] px-5 py-5"
      }`}
      style={{
        shadowColor: "#0B0B0B",
        shadowOpacity: 0.06,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      <View className="mb-3 flex-row items-center gap-2">
        <View className="h-8 w-8 items-center justify-center rounded-full border border-[#E5AF25]/40 bg-[#FFF8E8]">
          <Ionicons name="lock-open-outline" size={16} color={ACCENT} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-base font-bold text-neutral-900">
            Unlocked profiles
          </Text>
          <Text className="text-xs text-neutral-400">
            Switch product to see who you have unlocked
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh unlocked profiles"
          disabled={isLoading || !hasEntityType}
          onPress={onRetry}
          className={`h-9 w-9 items-center justify-center rounded-full border border-[#E5AF25]/40 bg-[#FFF8E8] active:opacity-80 ${
            isLoading || !hasEntityType ? "opacity-50" : ""
          }`}
        >
          {isLoading ? (
            <BubbleBufferLoader />
          ) : (
            <Ionicons name="refresh" size={16} color={ACCENT} />
          )}
        </Pressable>
      </View>

      {products.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 pb-1"
        >
          {products.map((product) => {
            const id = product.id ?? product.slug ?? "";
            const selected = id === selectedProductId;

            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => onSelectProduct(id)}
                className={`rounded-full border px-3.5 py-2 active:opacity-80 ${
                  selected
                    ? "border-[#E5AF25] bg-[#FFF8E8]"
                    : "border-neutral-200 bg-[#F7F4EC]"
                }`}
              >
                <Text
                  className={`text-[13px] font-semibold ${
                    selected ? "text-[#C8960A]" : "text-neutral-600"
                  }`}
                >
                  {product.name ?? "Service"}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View className={compact ? "mt-3 gap-2.5" : "mt-4 gap-3"}>
        {!hasEntityType ? (
          <Text className="px-1 py-3 text-center text-sm text-neutral-500">
            Unlocks are not available for this service yet.
          </Text>
        ) : isLoading ? (
          <View className="items-center py-6">
            <BubbleBufferLoader />
            <Text className="mt-2 text-sm text-neutral-500">
              Loading unlocked profiles...
            </Text>
          </View>
        ) : loadError ? (
          <View className="items-center py-4">
            <Text className="text-center text-sm text-neutral-500">
              {loadError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              className="mt-2 active:opacity-80"
            >
              <Text className="text-sm font-semibold text-[#C8960A]">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : profiles.length === 0 ? (
          <Text className="px-1 py-3 text-center text-sm text-neutral-500">
            You have not unlocked any profiles for this product yet.
          </Text>
        ) : (
          profiles.map((profile) => {
            const name = profile.codename;
            const location = getLocationLabel(profile);
            const category =
              typeof profile.category === "string" && profile.category.trim()
                ? profile.category.replaceAll("_", " ")
                : "";

            return (
              <Pressable
                key={profile.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${name}`}
                onPress={() => onOpenProfile(profile)}
                className={`flex-row items-center gap-3 rounded-2xl bg-[#F7F4EC] active:opacity-80 ${
                  compact ? "px-3 py-3" : "px-4 py-3.5"
                }`}
              >
                <UnlockedProfileAvatar photoKey={profile.photo_url} name={name} />
                <View className="min-w-0 flex-1">
                  <Text
                    className="text-sm font-semibold text-neutral-900"
                    numberOfLines={1}
                  >
                    {name}
                  </Text>
                  <Text className="mt-0.5 text-xs text-neutral-400" numberOfLines={1}>
                    {[category, location].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#A3A3A3" />
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}
