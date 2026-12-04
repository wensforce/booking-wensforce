import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { useProducts } from "../../hooks/useProducts";
import { themeColors } from "../../lib/theme";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import { HOME_SHELL_BACKGROUND } from "../layout/ScreenContainer";
import { BODYGUARD_TYPE_PATH } from "./homeServices";
import { ScrollEnter, useScrollEnterPlay } from "./homeScrollEnter";

const CARD_BORDER = "#E0BE68";
const CARD_HEIGHT = 280;
const CARD_GAP = 16;

/** @type {{ title: string; body: string; icon: keyof typeof Ionicons.glyphMap; image: number }[]} */
const USE_CASES = [
  {
    title: "Wedding",
    body: "Elegant security for your special day.",
    icon: "heart",
    image: require("../../assets/images/slider2.png"),
  },
  {
    title: "Corporate Event",
    body: "Professional security for business events.",
    icon: "briefcase",
    image: require("../../assets/images/slider1.png"),
  },
  {
    title: "Celebrity / VIP",
    body: "Elite protection for high-profile guests.",
    icon: "star",
    image: require("../../assets/images/bodyguard-bg.png"),
  },
  {
    title: "Airport",
    body: "Safe and secure transfers at airports.",
    icon: "airplane",
    image: require("../../assets/images/car-bg.png"),
  },
  {
    title: "Family Travel",
    body: "Security for you and your loved ones.",
    icon: "people",
    image: require("../../assets/images/slider3.png"),
  },
];

/**
 * @param {object} props
 * @param {typeof USE_CASES[number]} props.item
 * @param {() => void} [props.onPress]
 * @returns {import("react").ReactElement}
 */
function UseCaseCard({ item, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={onPress}
      className="overflow-hidden rounded-2xl"
      style={{
        width: "100%",
        height: CARD_HEIGHT,
        borderWidth: 1,
        borderColor: CARD_BORDER,
      }}
    >
      <Image
        source={item.image}
        contentFit="cover"
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <LinearGradient
        colors={["rgba(8,10,16,0.15)", "rgba(8,10,16,0.82)"]}
        locations={[0.2, 1]}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View className="flex-1 justify-end px-4 pb-4 pt-5">
        <View
          className="mb-3 h-11 w-11 items-center justify-center rounded-full"
          style={{
            backgroundColor: "rgba(12, 14, 22, 0.72)",
            borderWidth: 1.5,
            borderColor: CARD_BORDER,
          }}
        >
          <Ionicons name={item.icon} size={18} color={themeColors.primary} />
        </View>
        <Text className="text-base font-bold text-white">{item.title}</Text>
        <Text className="mt-1 text-xs leading-4 text-white/80">{item.body}</Text>
        <View
          className="mt-4 h-8 w-8 items-center justify-center rounded-full"
          style={{
            backgroundColor: "rgba(12, 14, 22, 0.7)",
            borderWidth: 1,
            borderColor: "rgba(224, 190, 104, 0.7)",
          }}
        >
          <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * Web home strip — popular bodyguard use cases.
 *
 * @param {object} props
 * @param {(target: import("./homeServices").ProductTypeRoute) => void} [props.navigateToProductType]
 * @returns {import("react").ReactElement}
 */
export default function HomeUseCases({ navigateToProductType }) {
  const sectionRef = useRef(null);
  const { play, onHostLayout } = useScrollEnterPlay(sectionRef);
  const { products } = useProducts();

  const openBodyguardTypes = useCallback(() => {
    const product = (products ?? []).find((item) => {
      const slug = item.slug ?? item.id ?? "";
      return slug === "bodyguard";
    });

    navigateToProductType?.({
      pathname: BODYGUARD_TYPE_PATH,
      params: {
        productId: product?.id ?? "",
        productSlug: product?.slug ?? "bodyguard",
        productName: product?.name ?? "Bodyguard",
      },
    });
  }, [navigateToProductType, products]);

  return (
    <View
      ref={sectionRef}
      collapsable={false}
      className="w-full py-10"
      style={{ backgroundColor: HOME_SHELL_BACKGROUND }}
      onLayout={onHostLayout}
    >
      <View style={[wideContentColumnStyle(), { width: "75%", maxWidth: "75%", alignSelf: "center" }]}>
        <View className="mb-6 flex-row items-end justify-between gap-4">
          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row items-center gap-2">
              <View className="h-0.5 w-6 rounded-full bg-primary" />
              <Text className="text-xs font-bold tracking-[0.18em] text-primary">
                POPULAR USE CASES
              </Text>
            </View>
            <Text className="text-3xl font-bold text-neutral-900">
              Find the{" "}
              <Text style={{ color: themeColors.primary, fontStyle: "italic" }}>
                Perfect Service
              </Text>
            </Text>
            <Text className="text-base text-neutral-600">
              Choose from our most popular use cases to get started quickly.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View all bodyguards"
            onPress={openBodyguardTypes}
            className="flex-row items-center gap-1 px-2 py-1"
          >
            <Text className="text-sm font-semibold text-neutral-800">View All</Text>
            <Ionicons name="arrow-forward" size={16} color={themeColors.foreground} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", width: "100%", gap: CARD_GAP }}>
          {USE_CASES.map((item, index) => (
            <ScrollEnter
              key={item.title}
              index={index}
              play={play}
              rise
              style={{ flex: 1, minWidth: 0 }}
            >
              <UseCaseCard item={item} onPress={openBodyguardTypes} />
            </ScrollEnter>
          ))}
        </View>
      </View>
    </View>
  );
}
