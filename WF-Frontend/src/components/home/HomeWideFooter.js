import { Ionicons } from "@expo/vector-icons";
import { Linking, Pressable, Text, View } from "react-native";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import WensForceLogo from "../brand/WensForceLogo";

const FOOTER_BG = "#050505";
const GOLD = "#C9A227";
const MUTED = "#8A8A8A";
const PHONE = "+91-73046 07954";
const EMAIL = "concierge@wensforce.com";

/** @type {{ label: string; onPress?: () => void }[]} */
const LEGAL_LINKS = [
  { label: "Privacy Policy" },
  { label: "Terms & Conditions" },
  
  {
    label: "Contact Us",
    onPress: () => {
      void Linking.openURL(`mailto:${EMAIL}`);
    },
  },
];

/**
 * Site footer for the laptop / desktop home screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeWideFooter() {
  return (
    <View
      accessibilityRole="contentinfo"
      style={{ backgroundColor: FOOTER_BG }}
    >
      <View
        className="items-center py-12"
        style={wideContentColumnStyle()}
      >
        <WensForceLogo size={72} minSize={72} maxSize={72} />

        <Text
          className="mt-5 text-center text-[13px] font-bold tracking-[0.22em]"
          style={{ color: GOLD }}
        >
          WENS FORCE INTERNATIONAL PRIVATE LIMITED
        </Text>

        <Text className="mt-3 text-center text-sm" style={{ color: GOLD }}>
          CIN : U80100MH2025PTC442268
        </Text>
        <Text className="mt-1 text-center text-sm" style={{ color: GOLD }}>
          PSARA Licence : PSA/L/21/MH/2026/MAY/3/6271
        </Text>
        <Text
          className="mt-1 text-center text-sm"
          style={{ color: GOLD, fontStyle: "italic" }}
        >
          Where Every Journey Becomes an Arrival.
        </Text>

        <Text className="mt-4 text-center text-sm leading-5" style={{ color: MUTED }}>
          89, 2nd Flr, 138/148, Mahendra Chamber, Empire Building,
        </Text>
        <Text className="text-center text-sm leading-5" style={{ color: MUTED }}>
          Dr. Dadabhai Nowroji Road, Stock Exchange,
        </Text>
        <Text className="text-center text-sm leading-5" style={{ color: MUTED }}>
          Opp. CSMT Fort, Mumbai – 400001
        </Text>

        <View className="mt-5 flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {LEGAL_LINKS.map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="link"
              accessibilityLabel={item.label}
              onPress={item.onPress}
              className="active:opacity-80"
            >
              <Text className="text-sm" style={{ color: MUTED }}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="mt-4 flex-row flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Call ${PHONE}`}
            onPress={() => {
              void Linking.openURL(`tel:${PHONE.replace(/[\s-]/g, "")}`);
            }}
            className="flex-row items-center gap-1.5 active:opacity-80"
          >
            <Ionicons name="call" size={14} color={MUTED} />
            <Text className="text-sm" style={{ color: MUTED }}>
              {PHONE}
            </Text>
          </Pressable>
          <Text style={{ color: MUTED }}>·</Text>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Email ${EMAIL}`}
            onPress={() => {
              void Linking.openURL(`mailto:${EMAIL}`);
            }}
            className="flex-row items-center gap-1.5 active:opacity-80"
          >
            <Ionicons name="mail" size={14} color={MUTED} />
            <Text className="text-sm" style={{ color: MUTED }}>
              {EMAIL}
            </Text>
          </Pressable>
        </View>

        <Text className="mt-4 text-center text-xs" style={{ color: MUTED }}>
          © 2026 WENS Force Pvt. Ltd. All rights reserved.
        </Text>
      </View>
    </View>
  );
}
