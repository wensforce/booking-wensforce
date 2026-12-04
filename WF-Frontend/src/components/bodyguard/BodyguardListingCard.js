import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { useSelector } from "react-redux";
import { getClientProfile } from "../../api/client.api";
import { isLoggedIn as selectIsLoggedIn } from "../../app/store/slices/auth.slice";
import {
  getBlurredBodyguardPhotoUrl,
  getUnblurredBodyguardPhotoUrl,
} from "../../api/s3.api";
import { formatClientPhoneForWatermark } from "../../lib/formatClientPhone";
import { bodyguardTypeLabel } from "../../lib/bodyguardTypeLabel";
import ProfilePhotoWatermarks from "../profile/ProfilePhotoWatermarks";

/**
 * @param {string} id
 * @returns {string}
 */

function formatGuardId(id) {
  if (typeof id !== "string" || !id.trim()) {
    return "Guard #----";
  }

  const suffix = id.replace(/\D/g, "").slice(-4) || id.slice(-4);
  return `Guard #${suffix}`;
}

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function asTrimmedString(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  return value.trim();
}


/**
 * @param {unknown} physique
 * @returns {string|null}
 */
function formatHeight(physique) {
  if (!physique || typeof physique !== "object") return null;

  const tall = /** @type {Record<string, unknown>} */ (physique).tall;

  if (typeof tall === "string" && tall.trim()) {
    return tall.trim();
  }

  if (typeof tall === "number") {
    return `${tall} cm`;
  }

  return null;
}



/**
 * @param {unknown} value
 * @returns {string|null}
 */
function formatExperience(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value === 1 ? "1 year" : `${value} years`;
  }

  const raw = asTrimmedString(value);
  if (!raw) return null;

  if (/year/i.test(raw)) {
    return raw;
  }

  const amount = Number(raw);
  if (Number.isFinite(amount)) {
    return amount === 1 ? "1 year" : `${amount} years`;
  }

  return `${raw} years`;
}

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function asStringList(value) {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => item.trim()),
    ),
  ];
}

/**
 * @param {Record<string, unknown>|null|undefined} languages
 * @returns {string[]}
 */
function getSpokenLanguages(languages) {
  if (!languages || typeof languages !== "object") return [];

  const labels = {
    language_english: "English",
    language_hindi: "Hindi",
    language_marathi: "Marathi",
    language_gujarati: "Gujarati",
  };

  const spoken = [];

  for (const [key, label] of Object.entries(labels)) {
    const level = languages[key];
    if (typeof level === "number" && level > 0) {
      spoken.push(label);
    }
  }

  return spoken;
}

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Gold used for labels, grid rules, and the card outline. */
const INFO_LABEL_COLOR = "#C79A22";
const INFO_RULE_COLOR = "rgba(235, 217, 166, 0.5)";
const CARD_BORDER_COLOR = "#E0BE68";
const PHOTO_HEIGHT_RATIO = 0.6;

/**
 * Info-section metrics measured from the design reference (596px-wide card,
 * 478px info section) and scaled with the card width. The photo takes whatever
 * height is left, so spacing inside the grid never stretches.
 *
 * @param {number} width
 * @param {number} cardHeight
 * @returns {Record<string, number>}
 */
function getInfoTypography(width, cardHeight) {
  const cardWidth = width > 0 ? width : 596;
  // ~490 is the full content height at k = 1 (3 grid rows, 2-line skills,
  // button). The 40% pane is a hard cap, so k shrinks until everything fits.
  const heightLimit = cardHeight > 0 ? (cardHeight * 0.4) / 580 : Infinity;
  const k = clamp(Math.min(cardWidth / 596, heightLimit), 0.3, 1.25);
  // Text sizes keep a legibility minimum; spacing shrinks a bit faster (ks).
  const ks = k * 0.8;
  const px = (value, min = 0) => Math.max(min, Math.round(value * k));
  const sp = (value) => Math.round(value * ks);

  return {
    inset: px(22),
    gridTop: sp(18),
    label: px(17, 8),
    labelLine: px(20, 10),
    fieldGap: sp(5),
    value: px(22, 10),
    valueLine: px(27, 12),
    skills: px(19, 9),
    skillsLine: px(24, 11),
    cellTop: sp(15),
    firstCellTop: sp(2),
    cellBottom: sp(22),
    // Fixed row height = cellTop + labelLine + fieldGap + valueLine + cellBottom
    rowMinHeight: sp(15) + px(20, 10) + sp(5) + px(27, 12) + sp(22),
    cellLeftEdge: px(3),
    cellGutter: px(25),
    skillsTop: sp(20),
    skillsGap: sp(7),
    buttonGapTop: sp(26),
    button: px(26, 11),
    buttonLine: px(32, 14),
    buttonPad: sp(28),
    buttonRadius: px(22),
    buttonBorder: Math.max(1.5, Math.round(2.5 * k * 10) / 10),
    bottom: sp(20),
  };
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {boolean} [props.isSkills]
 * @param {Record<string, number>} props.type
 * @returns {import("react").ReactElement}
 */
function DetailField({ label, value, isSkills = false, type }) {
  return (
    <View className="w-full min-w-0" style={{ flexShrink: 1 }}>
      <Text
        className="font-bold uppercase"
        style={{
          color: INFO_LABEL_COLOR,
          fontSize: type.label,
          lineHeight: type.labelLine,
          letterSpacing: type.label * 0.06,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        className={isSkills ? "font-medium text-black" : "font-semibold text-black"}
        style={{
          marginTop: isSkills ? type.skillsGap : type.fieldGap,
          fontSize: isSkills ? type.skills : type.value,
          lineHeight: isSkills ? type.skillsLine : type.valueLine,
               flexShrink: 1,
        }}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {value}
      </Text>
    </View>
  );
}


/**
 * @param {unknown} value
 * @returns {Record<string, unknown>|null}
 */
function asRecord(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return /** @type {Record<string, unknown>} */ (value);
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * @param {unknown} value
 * @returns {unknown[]}
 */
function asList(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Bodyguard listing card (locked or unlocked) — 60% photo / 40% details in two columns.
 *
 * @param {object} props
 * @param {import("../../api/bodyguard.api").LockedBodyguardProfile} props.profile
 * @param {string} props.locationLabel
 * @param {boolean} [props.isUnlocked]
 * @param {import("../../api/bodyguard.api").UnlockedBodyguardProfile|null} [props.unlockedProfile]
 * @param {boolean} [props.isRevealing]
 * @param {boolean} [props.insufficientCredits]
 * @param {() => void} [props.onReveal]
 * @param {() => void} [props.onView]
 * @param {boolean} [props.fullScreen]
 * @returns {import("react").ReactElement}
 */
export default function BodyguardListingCard({
  profile,
  locationLabel,
  isUnlocked = false,
  unlockedProfile = null,
  isRevealing = false,
  insufficientCredits = false,
  onReveal,
  onView,
  fullScreen = false,
}) {
  const loggedIn = useSelector(selectIsLoggedIn);
  const [lockedPhotoUrl, setLockedPhotoUrl] = useState(null);
  const [unlockedPhotoUrl, setUnlockedPhotoUrl] = useState(null);
  const [isResolvingUnlockedPhoto, setIsResolvingUnlockedPhoto] = useState(false);
  const [isUnlockedPhotoReady, setIsUnlockedPhotoReady] = useState(false);
  const [watermarkText, setWatermarkText] = useState("");
  const [cardHeight, setCardHeight] = useState(0);
  const [infoSize, setInfoSize] = useState({ width: 0, height: 0 });

  const photoUrl = isUnlocked ? unlockedPhotoUrl : lockedPhotoUrl;
  const showUnlockedPhotoLoader =
    isUnlocked &&
    (isResolvingUnlockedPhoto || (Boolean(unlockedPhotoUrl) && !isUnlockedPhotoReady));

  const detailSource =
    isUnlocked && unlockedProfile
      ? /** @type {Record<string, unknown>} */ (unlockedProfile)
      : /** @type {Record<string, unknown>} */ (profile);

  useEffect(() => {
    if (!isUnlocked || !loggedIn) {
      setWatermarkText("");
      return;
    }

    let cancelled = false;

    async function loadWatermark() {
      try {
        const data = await getClientProfile();
        const text = formatClientPhoneForWatermark(data.profile);
        if (!cancelled) {
          setWatermarkText(text);
        }
      } catch {
        if (!cancelled) {
          setWatermarkText("");
        }
      }
    }

    void loadWatermark();

    return () => {
      cancelled = true;
    };
  }, [isUnlocked, loggedIn]);

  useEffect(() => {
    setIsUnlockedPhotoReady(false);
  }, [isUnlocked, unlockedPhotoUrl]);

  useEffect(() => {
    if (!isUnlocked) {
      setUnlockedPhotoUrl(null);
      setIsResolvingUnlockedPhoto(false);
      return undefined;
    }

    let cancelled = false;
    const raw = unlockedProfile?.photo_url;

    setUnlockedPhotoUrl(null);
    setIsResolvingUnlockedPhoto(true);

    async function loadUnblurredPhoto() {
      try {
        const url = await getUnblurredBodyguardPhotoUrl(raw);
        if (!cancelled) setUnlockedPhotoUrl(url);
      } catch {
        if (!cancelled) setUnlockedPhotoUrl(null);
      } finally {
        if (!cancelled) setIsResolvingUnlockedPhoto(false);
      }
    }

    void loadUnblurredPhoto();

    return () => {
      cancelled = true;
    };
  }, [isUnlocked, unlockedProfile?.photo_url]);

  useEffect(() => {
    if (isUnlocked) {
      return;
    }

    let cancelled = false;
    setLockedPhotoUrl(null);

    async function loadBlurredPhoto() {
      try {
        const url = await getBlurredBodyguardPhotoUrl(profile.photo_blurred_key);
        if (!cancelled) {
          setLockedPhotoUrl(url);
        }
      } catch {
        if (!cancelled) {
          setLockedPhotoUrl(null);
        }
      }
    }

    void loadBlurredPhoto();

    return () => {
      cancelled = true;
    };
  }, [isUnlocked, profile.photo_blurred_key]);

  const typeKey = String(detailSource.type ?? profile.type ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const typeLabel = bodyguardTypeLabel(typeKey) || null;
  const typeBorderColor =
    { in_house: "#C9A227", free: "#263B59", paid: "#B8B2A6" }[typeKey] ?? null;
  const creditCost = Number(profile.credit) || 0;
  const creditLabel =
    creditCost === 1 ? "1 Credit" : `${creditCost} Credits`;
  const gender = asTrimmedString(detailSource.gender);
  const experience = formatExperience(
    detailSource.experience ?? profile.experience,
  );
  const physique = asRecord(detailSource.physique ?? profile.physique);
  const height = formatHeight(physique);
  
  const languages = getSpokenLanguages(
    asRecord(detailSource.languages ?? profile.languages),
  );
  const skills = asStringList(asList(detailSource.skills)).join(", ");
  const regime = asTrimmedString(detailSource.army_regime ?? profile.army_regime);

  // Fixed 3×2 grid. Each of the 6 fields keeps its designated slot.
  // Skills fills the first slot that has no data — it never displaces a real field.
  const fixedSlots = [
    gender ? { label: "Gender", value: gender } : null,
    height ? { label: "Height", value: height } : null,
    locationLabel ? { label: "Location", value: locationLabel } : null,
    experience ? { label: "Experience", value: experience } : null,
    languages.length > 0 ? { label: "Languages", value: languages.join(", ") } : null,
    regime ? { label: "Regime", value: regime } : null,
  ];

  let skillsInGrid = false;
  if (skills) {
    const skillsField = { label: "Skills", value: skills, isSkills: true };
    const emptyIdx = fixedSlots.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      fixedSlots[emptyIdx] = skillsField;
      skillsInGrid = true;
    }
    // If all 6 slots are filled, Skills shows below the grid instead.
  }

  const detailRows = [
    [fixedSlots[0], fixedSlots[1]],
    [fixedSlots[2], fixedSlots[3]],
    [fixedSlots[4], fixedSlots[5]],
  ];

  const infoType = getInfoTypography(infoSize.width, cardHeight);

  const photoHeight =
    cardHeight > 0 ? Math.round(cardHeight * PHOTO_HEIGHT_RATIO) : undefined;
  const detailsHeight =
    photoHeight != null && cardHeight > 0 ? cardHeight - photoHeight : undefined;

  // Fonts and paddings come from the measured card, so the first render uses
  // fallbacks and then snaps. Hide the card (opacity only — its layout size is
  // untouched) until it has been measured.
  const isMeasured = infoSize.width > 0 && cardHeight > 0;

  const openFromCard = () => {
    if (isRevealing) return;
    if (isUnlocked) onView?.();
    else onReveal?.();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isUnlocked ? "View profile" : "Reveal profile"}
      disabled={isRevealing}
      onPress={openFromCard}
      style={[
        fullScreen ? styles.fullCard : styles.compactCard,
        { opacity: isMeasured ? 1 : 0 },
      ]}
      onLayout={(event) => {
        const nextHeight = Math.round(event.nativeEvent.layout.height);
        if (nextHeight > 0 && Math.abs(nextHeight - cardHeight) > 1) {
          setCardHeight(nextHeight);
        }
      }}
    >
      <View
        className="overflow-hidden rounded-2xl border bg-surface"
        style={{ flex: 1, minHeight: 0, borderColor: CARD_BORDER_COLOR }}
      >
      <View
        style={[styles.photoPane, photoHeight != null && { height: photoHeight }]}
      >
        {isUnlocked ? (
          <>
            {unlockedPhotoUrl ? (
              <Image
                key={unlockedPhotoUrl}
                source={{ uri: unlockedPhotoUrl }}
                style={[
                  styles.photoImage,
                  { opacity: isUnlockedPhotoReady ? 1 : 0 },
                ]}
                contentFit="contain"
                contentPosition="top"
                cachePolicy="memory-disk"
                onLoad={() => setIsUnlockedPhotoReady(true)}
                onError={() => setIsUnlockedPhotoReady(true)}
              />
            ) : (
              <View style={styles.photoImage} className="bg-white/5" />
            )}
            {showUnlockedPhotoLoader ? (
              <View style={styles.photoLoader}>
                <BubbleBufferLoader />
              </View>
            ) : null}
          </>
        ) : photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.photoImage}
            contentFit="cover"
            contentPosition="top"
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.photoImage} className="bg-white/5" />
        )}

        {isUnlocked ? <ProfilePhotoWatermarks text={watermarkText} /> : null}

        <LinearGradient
          colors={["transparent", "transparent", "rgba(0,0,0,0.72)"]}
          locations={[0, 0.58, 1]}
          style={styles.photoScrim}
        />

        <View
          className={`absolute left-3 top-3 rounded-md border px-2 py-1 ${
            isUnlocked
              ? "border-[#22C55E]/40 bg-black/70"
              : "border-primary/40 bg-black/70"
          }`}
        >
          <Text
            className={`text-[9px] font-bold tracking-[0.12em] ${
              isUnlocked ? "text-[#22C55E]" : "text-primary"
            }`}
          >
            {isUnlocked ? "UNLOCKED" : "LOCKED"}
          </Text>
        </View>

        {!isUnlocked ? (
          <View className="absolute right-3 top-3 rounded-md bg-primary px-2 py-1">
            <Text className="text-[9px] font-extrabold tracking-wide text-black">
              {creditLabel}
            </Text>
          </View>
        ) : null}

        <View className="absolute bottom-3 left-3 right-3 flex-row items-center justify-between">
          <Text className="text-[10px] font-medium tracking-[0.08em] text-white/70">
            {formatGuardId(profile.id)}
          </Text>
          {typeLabel ? (
            <View
              className="rounded-md px-2 py-1"
              style={{
                backgroundColor: typeBorderColor ?? "#F5B400",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.25)",
              }}
            >
              <Text
                className="text-[9px] font-extrabold"
                style={{ color: typeKey === "free" ? "#FFFFFF" : "#000000" }}
              >
                {typeLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.detailsPane,
          detailsHeight != null && { height: detailsHeight },
        ]}
        onLayout={(event) => {
          const nextWidth = Math.round(event.nativeEvent.layout.width);
          if (nextWidth > 0 && Math.abs(nextWidth - infoSize.width) > 1) {
            setInfoSize({ width: nextWidth, height: 0 });
          }
        }}
      >
        {/* Scrollable grid area — button stays pinned below */}
        <View style={styles.detailsScroll}>
          <View
            style={{
              paddingHorizontal: infoType.inset,
              paddingTop: infoType.gridTop,
            }}
          >
          {detailRows.map((row, rowIndex) => (
            <View
              key={`details-row-${rowIndex}`}
              style={[styles.detailRow, { borderBottomColor: INFO_RULE_COLOR, minHeight: infoType.rowMinHeight }]}
            >
              {row.map((field, colIndex) => (
                <View
                  key={field?.label ?? `empty-${rowIndex}-${colIndex}`}
                  style={[
                    styles.detailCell,
                    colIndex === 1 && {
                      borderLeftWidth: StyleSheet.hairlineWidth,
                      borderLeftColor: INFO_RULE_COLOR,
                    },
                    {
                      paddingTop:
                        rowIndex === 0 ? infoType.firstCellTop : infoType.cellTop,
                      paddingBottom: infoType.cellBottom,
                      paddingLeft:
                        colIndex === 0 ? infoType.cellLeftEdge : infoType.cellGutter,
                      paddingRight: colIndex === 0 ? infoType.cellLeftEdge * 4 : 0,
                    },
                  ]}
                >
                  {field ? (
                    <DetailField
                      label={field.label}
                      value={field.value}
                      isSkills={field.isSkills ?? false}
                      type={infoType}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          ))}

          {skills && !skillsInGrid ? (
            <View
              style={{
                paddingTop: infoType.skillsTop,
                paddingHorizontal: infoType.cellLeftEdge,
              }}
            >
              <DetailField label="Skills" value={skills} isSkills type={infoType} />
            </View>
          ) : null}
          </View>
        </View>

        <View
          style={[
            styles.actions,
            {
              paddingHorizontal: infoType.inset,
              paddingTop: 2,
              paddingBottom: infoType.bottom * 2,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              width: "70%",
              alignSelf: "center",
              alignItems: "center",
              paddingVertical: infoType.buttonPad,
              borderRadius: infoType.buttonRadius,
              borderWidth: isUnlocked ? infoType.buttonBorder : insufficientCredits ? 1 : 0,
              borderColor: isUnlocked ? "#F5B400" : "rgba(255,255,255,0.1)",
              backgroundColor: isUnlocked
                ? "#FFFFFF"
                : insufficientCredits
                  ? "rgba(255,255,255,0.1)"
                  : "#F5B400",
              opacity: isRevealing ? 0.7 : 1,
            }}
          >
            {isRevealing ? (
              <BubbleBufferLoader />
            ) : (
              <Text
                style={{
                  fontSize: infoType.button,
                  lineHeight: infoType.buttonLine,
                  fontWeight: "700",
                  color: isUnlocked
                    ? "#F5B400"
                    : insufficientCredits
                      ? "#9CA3AF"
                      : "#000000",
                }}
              >
                {isUnlocked
                  ? "View Profile"
                  : insufficientCredits
                    ? "Need Credits"
                    : "Reveal Profile"}
              </Text>
            )}
          </View>
        </View>
      </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fullCard: {
    flex: 1,
    height: "100%",
    minHeight: 0,
  },
  compactCard: {
    height: 360,
  },
  photoPane: {
    height: "60%",
    minHeight: 0,
    overflow: "hidden",
    backgroundColor: "#0C0B09",
    position: "relative",
  },
  photoImage: {
    width: "100%",
    height: "100%",
  },
  photoLoader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0C0B09",
  },
  photoScrim: {
    ...StyleSheet.absoluteFill,
  },
  detailsPane: {
    height: "40%",
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    flexDirection: "column",
  },
  detailsScroll: {
    flex: 1,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailCell: {
    flex: 1,
    minWidth: 0,
  },
  actions: {
    flexShrink: 0,
    justifyContent: "center",
  },
});
