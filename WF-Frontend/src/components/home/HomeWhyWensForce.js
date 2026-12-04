import { Ionicons } from "@expo/vector-icons";
import { useRef } from "react";
import { Text, View } from "react-native";
import { themeColors } from "../../lib/theme";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import { ScrollEnter, useScrollEnterPlay } from "./homeScrollEnter";

const SECTION_BG = "#F7F1E4";
const CARD_BORDER = "#E0BE68";
const ICON_BG = "#F4E7C3";

/** @type {{ title: string; body: string; icon: keyof typeof Ionicons.glyphMap }[]} */
const POINTS = [
  {
    title: "KYC Verified",
    body: "All professionals are fully KYC verified.",
    icon: "shield-checkmark",
  },
  {
    title: "Background Checked",
    body: "Rigorous background verification for your safety.",
    icon: "id-card-outline",
  },
  {
    title: "Trained Professionals",
    body: "Skilled and experienced professionals.",
    icon: "school-outline",
  },
  {
    title: "24/7 Support",
    body: "Always here to assist you, anytime.",
    icon: "headset-outline",
  },
];

/**
 * Web home strip — trust points, matching existing home chrome.
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeWhyWensForce() {
  const sectionRef = useRef(null);
  const { play, onHostLayout } = useScrollEnterPlay(sectionRef);

  return (
    <View
      ref={sectionRef}
      collapsable={false}
      className="w-full py-10"
      style={{ backgroundColor: SECTION_BG }}
      onLayout={onHostLayout}
    >
      <View style={wideContentColumnStyle()}>
        <View className="mb-6 gap-1.5">
          <View className="flex-row items-center gap-2">
            <View className="h-0.5 w-6 rounded-full bg-primary" />
            <Text className="text-xs font-bold tracking-[0.18em] text-primary">
              WHY WENS FORCE
            </Text>
          </View>
          <Text className="text-3xl font-bold text-neutral-900">
            Your Trust,{" "}
            <Text style={{ color: themeColors.primary }}>Our Priority</Text>
          </Text>
          <Text className="text-base text-neutral-600">
            Book with confidence. We ensure the highest standards of safety and
            professionalism.
          </Text>
        </View>

        <View className="w-full items-center" style={{ paddingHorizontal: 54 }}>
          <View
            className="w-full flex-row rounded-2xl bg-white px-4 py-6"
            style={{
              alignItems: "stretch",
              borderWidth: 1,
              borderColor: CARD_BORDER,
            }}
          >
            {POINTS.map((point, index) => (
              <ScrollEnter
                key={point.title}
                index={index}
                play={play}
                rise
                className="min-w-0 flex-1"
                style={{
                  paddingHorizontal: 12,
                  borderRightWidth: index < POINTS.length - 1 ? 1 : 0,
                  borderRightColor: "rgba(224, 190, 104, 0.45)",
                }}
              >
                <View className="flex-1 items-center justify-center">
                  <View
                    className="mb-3 h-14 w-14 items-center justify-center rounded-full"
                    style={{ backgroundColor: ICON_BG }}
                  >
                    <Ionicons name={point.icon} size={26} color="#1A2744" />
                  </View>
                  <Text className="text-center text-sm font-bold text-neutral-900">
                    {point.title}
                  </Text>
                  <Text className="mt-1 text-center text-xs leading-4 text-neutral-600">
                    {point.body}
                  </Text>
                </View>
              </ScrollEnter>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
