import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

const NAVY = "#0B2545";
const GOLD = "#C9A227";
const MUTED = "#94A3B8";

const TERMS = [
  {
    title: "Your account",
    body: "Your mobile number is your Wens Force account. You confirm that the number is yours and that the details you provide are accurate.",
  },
  {
    title: "Bookings",
    body: "Service requests are subject to availability and confirmation. A booking is active only after Wens Force accepts it and any required payment or credits are applied.",
  },
  {
    title: "Payments and credits",
    body: "Prices, credits, and cancellation terms shown at checkout apply to that booking. Unused credits stay on your account and are not cash unless a booking policy says otherwise.",
  },
  {
    title: "Acceptable use",
    body: "Use the app only for lawful bookings. Do not misuse staff details, interfere with a service, or submit false information.",
  },
  {
    title: "Privacy",
    body: "We use your phone number, device, and location to sign you in, match services, and keep your account secure. We do not sell your personal information.",
  },
  {
    title: "Updates",
    body: "We may update these terms. Continuing to use Wens Force after an update means you accept the revised terms.",
  },
];

/**
 * Terms step shown before a new client account is created.
 *
 * @param {object} props
 * @param {"light"|"dark"} [props.tone="light"]
 * @param {boolean} [props.busy=false]
 * @param {() => void} props.onAccept - Called only after the checkbox is checked.
 * @param {() => void} props.onChangeNumber
 * @returns {import("react").ReactElement}
 */
export default function TermsAcceptance({
  tone = "light",
  busy = false,
  onAccept,
  onChangeNumber,
}) {
  const { width, height } = useWindowDimensions();
  const [accepted, setAccepted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const isDark = tone === "dark";
  const isCompact = width < 420;
  const titleColor = isDark ? "#FFFFFF" : NAVY;
  const bodyColor = isDark ? "#CBD5E1" : "#475569";
  const mutedColor = isDark ? MUTED : "#64748B";
  const borderColor = isDark ? "rgba(255,255,255,0.14)" : "#E2E8F0";
  const termsMaxHeight = Math.max(160, Math.min(height * (isCompact ? 0.34 : 0.42), 420));
  const horizontalPadding = isCompact ? 20 : 28;

  const handleContinue = () => {
    if (!accepted) {
      setShowHint(true);
      return;
    }
    onAccept();
  };

  return (
    <View
      className="w-full max-w-lg self-center justify-center"
      style={{
        paddingHorizontal: horizontalPadding,
        paddingVertical: isCompact ? 24 : 32,
      }}
    >
      <Text
        className={`text-center font-bold ${isCompact ? "text-xl" : "text-2xl"}`}
        style={{ color: titleColor }}
      >
        Terms & Conditions
      </Text>
      <Text
        className="mt-2 text-center leading-5"
        style={{ color: mutedColor, fontSize: isCompact ? 13 : 14 }}
      >
        Review and accept to create your Wens Force account.
      </Text>

      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator
        className="mt-5 rounded-2xl border px-4"
        style={{ maxHeight: termsMaxHeight, borderColor }}
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 20 }}
      >
        {TERMS.map((section) => (
          <View key={section.title} className="mb-4">
            <Text
              className="text-sm font-semibold"
              style={{ color: isDark ? GOLD : NAVY }}
            >
              {section.title}
            </Text>
            <Text className="mt-1 text-sm leading-5" style={{ color: bodyColor }}>
              {section.body}
            </Text>
          </View>
        ))}
      </ScrollView>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted, disabled: busy }}
        accessibilityLabel="I agree to the Terms and Conditions"
        disabled={busy}
        onPress={() => {
          setAccepted((current) => !current);
          setShowHint(false);
        }}
        className="mt-4 flex-row items-start gap-3 active:opacity-80"
        style={{ minHeight: 44 }}
      >
        <Ionicons
          name={accepted ? "checkbox" : "square-outline"}
          size={22}
          color={accepted ? GOLD : mutedColor}
        />
        <Text className="flex-1 text-sm leading-5" style={{ color: bodyColor }}>
          I have read and agree to the Terms and Conditions.
        </Text>
      </Pressable>

      {showHint && !accepted ? (
        <Text className="mt-2 text-xs" style={{ color: "#DC2626" }}>
          Check the box to create your account.
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={handleContinue}
        className={`mt-5 w-full items-center justify-center rounded-full py-4 active:opacity-90 ${
          busy || !accepted ? "opacity-60" : ""
        }`}
        style={{ backgroundColor: isDark ? GOLD : NAVY }}
      >
        <Text
          className="text-base font-bold"
          style={{ color: isDark ? NAVY : GOLD }}
        >
          {busy ? "Please wait..." : "Accept and continue"}
        </Text>
      </Pressable>

      
    </View>
  );
}
