import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { themeColors } from "../../lib/theme";
import { ScrollEnter, useScrollEnterPlay } from "./homeScrollEnter";

const SECTION_BG = "#F7F1E4";
const TITLE = "#141B2D";
const INITIAL_VISIBLE = 6;

/** @type {{ question: string; answer: string }[]} */
const FAQS = [
  {
    question: "I'm sceptical about prepaying this much. How do I know WENS Force is real?",
    answer:
      "Every professional is KYC verified with background checks before they appear on the platform. You unlock profiles with credits, then book through WENS Force — payments and bookings stay in-app, not over chat.",
  },
  {
    question: "Do I have to pay just to browse professionals?",
    answer:
      "No. You can browse categories and locked teasers for free. Credits are only used when you reveal a full profile or load more listings.",
  },
  {
    question: "How do credits and profile unlocks work?",
    answer:
      "Buy credits, then spend them to unlock a professional's full details — photo, experience, skills, and contact for booking. Unlocks stay on your account so you can return to that profile later.",
  },
  {
    question: "What happens after I book a bodyguard?",
    answer:
      "You pick a date, time, and location, then complete payment in the app. You'll see the booking under Bookings, and our team coordinates the professional for that slot.",
  },
  {
    question: "Are professionals background-checked and KYC verified?",
    answer:
      "Yes. Bodyguards and other professionals complete KYC, police verification, and background checks. We only list people who meet those standards.",
  },
  {
    question: "Is the armed bodyguard discreet, or will it look conspicuous?",
    answer:
      "Armed and unarmed options are both available. Professionals dress to the assignment — events, travel, or private security — so protection stays low-profile unless you ask otherwise.",
  },
  {
    question: "Can I book for a wedding, airport, or corporate event?",
    answer:
      "Yes. Choose a service, then a category such as event or permanent cover. Popular uses include weddings, VIP movements, airports, and family travel.",
  },
  {
    question: "What if I don't use all my credits?",
    answer:
      "Credits stay on your account until you spend them on unlocks or extra listings. They are not a membership trip pack — use them whenever you need a professional.",
  },
  {
    question: "Can someone else in my family use my account?",
    answer:
      "Bookings and unlocks sit on the signed-in account. Share the plan with family by having them use that account, or book on their behalf with the location and time they need.",
  },
];

/**
 * @param {object} props
 * @param {string} props.question
 * @param {string} props.answer
 * @param {boolean} props.open
 * @param {() => void} props.onToggle
 * @returns {import("react").ReactElement}
 */
function FaqRow({ question, answer, open, onToggle }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      className="rounded-2xl bg-white px-5 py-4"
      style={{
        shadowColor: "#0B0B0B",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      }}
    >
      <View className="flex-row items-center gap-4">
        <Text
          className="min-w-0 flex-1 text-[15px] font-semibold leading-6"
          style={{ color: TITLE }}
        >
          {question}
        </Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color="#6B7280"
        />
      </View>
      {open ? (
        <Text className="mt-3 text-sm leading-6 text-neutral-600">{answer}</Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Web home FAQ strip.
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeFaqs() {
  const [openIndex, setOpenIndex] = useState(/** @type {number|null} */ (null));
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef(null);
  const { play, onHostLayout } = useScrollEnterPlay(sectionRef);
  const visible = expanded ? FAQS : FAQS.slice(0, INITIAL_VISIBLE);

  return (
    <View
      ref={sectionRef}
      collapsable={false}
      className="w-full py-12"
      style={{ backgroundColor: SECTION_BG }}
      onLayout={onHostLayout}
    >
      <ScrollEnter index={0} play={play} rise>
      <View
        className="items-center"
        style={{ width: "52%", maxWidth: "52%", alignSelf: "center" }}
      >
        <Text
          className="text-center text-xs font-bold tracking-[0.22em]"
          style={{ color: themeColors.primary }}
        >
          YOUR QUESTIONS
        </Text>
        <Text
          className="mt-2 text-center text-4xl font-bold"
          style={{ color: TITLE }}
        >
          Honest Answers
        </Text>
        <Text className="mt-2 text-center text-base text-neutral-500">
          The questions clients ask — answered plainly.
        </Text>

        <View className="mt-8 w-full gap-3">
          {visible.map((item, index) => (
            <FaqRow
              key={item.question}
              question={item.question}
              answer={item.answer}
              open={openIndex === index}
              onToggle={() =>
                setOpenIndex((current) => (current === index ? null : index))
              }
            />
          ))}
        </View>

        {FAQS.length > INITIAL_VISIBLE ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "Show fewer questions" : "Load more questions"}
            onPress={() => {
              setExpanded((current) => !current);
              if (expanded) setOpenIndex(null);
            }}
            className="mt-8 rounded-full border border-neutral-200 bg-white px-6 py-2.5 active:opacity-80"
          >
            <Text className="text-sm font-semibold" style={{ color: TITLE }}>
              {expanded ? "Show less" : "Load more"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      </ScrollEnter>
    </View>
  );
}
