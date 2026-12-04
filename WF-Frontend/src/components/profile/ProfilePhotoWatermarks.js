import { Text, View } from "react-native";

const LEGAL_NOTICE =
  "UNAUTHORISED DISTRIBUTION OF IMAGES MAY LEAD TO LEGAL CASE";

/** @type {{ top: `${number}%`; left: `${number}%`; rotate: string }[]} */
const WATERMARK_TILES = [
  { top: "18%", left: "12%", rotate: "-28deg" },
  { top: "42%", left: "38%", rotate: "-28deg" },
  { top: "66%", left: "58%", rotate: "-28deg" },
];

/**
 * Repeated diagonal watermark overlay (e.g. viewer phone on unlocked photos).
 *
 * @param {object} props
 * @param {string|null|undefined} props.text
 * @returns {import("react").ReactElement|null}
 */
export default function ProfilePhotoWatermarks({ text }) {
  const label = typeof text === "string" ? text.trim() : "";
  if (!label) return null;

  return (
    <View
      className="absolute inset-0 items-center justify-center overflow-hidden"
      pointerEvents="none"
    >
      {WATERMARK_TILES.map((tile, index) => (
        <Text
          key={`${tile.top}-${tile.left}-${index}`}
          style={{
            position: "absolute",
            top: tile.top,
            left: tile.left,
            transform: [{ rotate: tile.rotate }],
          }}
          className="text-[11px] font-bold tracking-wide text-white/40"
        >
          {label}
        </Text>
      ))}
      <Text
        className="px-4 text-center text-lg font-bold leading-6 tracking-wide text-white/35"
        style={{
          maxWidth: "90%",
          textShadowColor: "rgba(0,0,0,0.35)",
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 3,
        }}
      >
        {LEGAL_NOTICE}
      </Text>
    </View>
  );
}
