import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import { themeColors } from "../../lib/theme";
import { useScrollEnterPlay } from "./homeScrollEnter";

const SECTION_BG = "#eceff4";
const CHEVRON = "#C5CDD8";
const CIRCLE_GAP = 56;
const CIRCLE_PAD = "16%";
const STEP_MS = 560;
const ENTER_MS = 520;
const KEYFRAMES_ID = "wf-how-it-works-step";

/** @type {{ step: string; title: string; body: string; icon: keyof typeof Ionicons.glyphMap; badge?: keyof typeof Ionicons.glyphMap }[]} */
const STEPS = [
  {
    step: "1",
    title: "Browse Free",
    body: "Explore profiles and categories without any cost.",
    icon: "search-outline",
  },
  {
    step: "2",
    title: "Reveal with Credits",
    body: "Use your credits to unlock detailed profiles.",
    icon: "card-outline",
    badge: "star",
  },
  {
    step: "3",
    title: "Book",
    body: "Select your preferred date and time.",
    icon: "calendar-outline",
    badge: "time",
  },
  {
    step: "4",
    title: "Pay",
    body: "Complete the payment securely.",
    icon: "shield-checkmark",
  },
];

function ensureStepKeyframes() {
  if (typeof document === "undefined") return;
  if (document.getElementById(KEYFRAMES_ID)) return;

  const style = document.createElement("style");
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes wfHowItWorksStep {
      from { opacity: 0; transform: translate3d(0, 22px, 0) scale(0.86); }
      to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
    }
    @keyframes wfHowItWorksChevron {
      from { opacity: 0; }
      to { opacity: 1; }
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {object} props
 * @param {typeof STEPS[number]} props.step
 * @returns {import("react").ReactElement}
 */
function HowItWorksCard({ step }) {
  return (
    <View
      className="items-center justify-center bg-white"
      style={{
        width: "100%",
        height: "100%",
        borderRadius: 9999,
        overflow: "hidden",
        paddingHorizontal: CIRCLE_PAD,
        paddingVertical: CIRCLE_PAD,
        shadowColor: "#0B0B0B",
        shadowOpacity: 0.06,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      <View className="relative mb-2 h-11 w-11 shrink-0 items-center justify-center">
        <Ionicons name={step.icon} size={30} color={themeColors.foreground} />
        {step.badge ? (
          <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full bg-white">
            <Ionicons name={step.badge} size={13} color={themeColors.primary} />
          </View>
        ) : null}
        <View
          className="absolute -right-2 -top-2 h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: themeColors.primary }}
        >
          <Text className="text-[11px] font-extrabold text-black">{step.step}</Text>
        </View>
      </View>
      <Text
        className="w-full text-center text-[15px] font-bold leading-5 text-neutral-900"
        style={{ flexShrink: 1 }}
      >
        {step.title}
      </Text>
      <Text
        className="mt-1 w-full text-center text-[13px] leading-[18px] text-neutral-600"
        style={{ flexShrink: 1 }}
      >
        {step.body}
      </Text>
    </View>
  );
}

/**
 * @param {number} index
 * @param {boolean} play
 * @returns {import("react-native").ViewStyle}
 */
function stepEnterStyle(index, play) {
  const delay = `${index * STEP_MS}ms`;
  if (!play) {
    return { opacity: 0 };
  }

  return {
    opacity: 1,
    animationName: "wfHowItWorksStep",
    animationDuration: `${ENTER_MS}ms`,
    animationDelay: delay,
    animationFillMode: "both",
    animationTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    animationIterationCount: 1,
    animation: `wfHowItWorksStep ${ENTER_MS}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay} both`,
  };
}

/**
 * Web-only home strip — browse, reveal, book, pay.
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeHowItWorks() {
  const sectionRef = useRef(null);
  const { play, enterId, onHostLayout } = useScrollEnterPlay(sectionRef);
  const [rowWidth, setRowWidth] = useState(0);
  const circleSize =
    rowWidth > 0
      ? Math.floor((rowWidth - CIRCLE_GAP * (STEPS.length - 1)) / STEPS.length)
      : undefined;

  useEffect(() => {
    ensureStepKeyframes();
  }, []);

  return (
    <View
      ref={sectionRef}
      collapsable={false}
      className="w-full py-8"
      style={{ backgroundColor: SECTION_BG }}
      onLayout={onHostLayout}
    >
      <View
        className="flex-row items-center"
        style={[wideContentColumnStyle(), { gap: CIRCLE_GAP }]}
        onLayout={(event) => {
          const nextWidth = Math.round(event.nativeEvent.layout.width);
          if (nextWidth > 0 && nextWidth !== rowWidth) {
            setRowWidth(nextWidth);
          }
        }}
      >
        {STEPS.map((step, index) => (
          <View
            key={`${step.step}-${enterId}`}
            style={[
              {
                width: circleSize,
                height: circleSize,
                position: "relative",
              },
              stepEnterStyle(index, play),
            ]}
          >
            <HowItWorksCard step={step} />
            {index < STEPS.length - 1 ? (
              <View
                pointerEvents="none"
                className="absolute items-center justify-center"
                style={{
                  right: -(CIRCLE_GAP / 2) - 11,
                  top: 0,
                  bottom: 0,
                  width: 22,
                  opacity: play ? 1 : 0,
                  animation: play
                    ? `wfHowItWorksChevron 280ms ease ${index * STEP_MS + 280}ms both`
                    : undefined,
                }}
              >
                <Ionicons name="chevron-forward" size={22} color={CHEVRON} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}
