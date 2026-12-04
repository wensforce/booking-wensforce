import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { gstLabel, readGst } from "../../lib/gst";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { useSelector } from "react-redux";
import { getClientProfile } from "../../api/client.api";
import {
  bodyguardPhotoKey,
  getUnblurredBodyguardPhotoUrl,
  resolveImageUrl,
} from "../../api/s3.api";
import { isLoggedIn as selectIsLoggedIn } from "../../app/store/slices/auth.slice";
import { nestedHomeStickyFooterScrollPadding } from "../../lib/homeFlowChrome";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import { formatClientPhoneForWatermark } from "../../lib/formatClientPhone";
import { resolveBookingCategory } from "../../lib/bookingCategory";
import Toast from "../../lib/toast";
import ProfilePhotoPreviewModal from "./ProfilePhotoPreviewModal";
import ProfilePhotoWatermarks from "./ProfilePhotoWatermarks";

/** @typedef {"overview"|"photos"|"packages"} ProfileTab */

const BOOKING_CREATE_PATH = "/(main)/(tabs)/(home)/booking/booking.create";
const PAGE_BG = "#FFFFFF";
const COMPACT_HERO_HEIGHT = 340;
/** Photos tab thumbnail — fixed height, image uses `contain` for native aspect ratio. */
const GALLERY_TAB_PHOTO_HEIGHT = 192;

const photoStyles = StyleSheet.create({
  fill: {
    width: "100%",
    height: "100%",
  },
  heroLayer: {
    ...StyleSheet.absoluteFill,
  },
  /**
   * Profile picture stays inside the hero. Absolute fill stops the intrinsic
   * image size from growing the card; contain keeps the full photo visible.
   */
  profilePhoto: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },
  compactHero: {
    width: "100%",
    height: COMPACT_HERO_HEIGHT,
  },
  wideHero: {
    flex: 1,
    width: "100%",
    minHeight: 280,
  },
  widePhotoColumn: {
    width: "44%",
    maxWidth: 520,
    minWidth: 0,
    alignSelf: "stretch",
    paddingVertical: 12,
  },
  heroPhotoInset: {
    ...StyleSheet.absoluteFillObject,
    top: 12,
    bottom: 12,
  },
  galleryFrame: {
    height: GALLERY_TAB_PHOTO_HEIGHT,
    maxWidth: "100%",
  },
});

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
 * @param {number|null|undefined} price
 * @param {"event"|"permanent"} [category]
 * @returns {string|null}
 */
function formatRate(price, category) {
  if (typeof price !== "number") return null;

  const formatted = price.toLocaleString("en-IN");
  const suffix = category === "event" ? " / 8 hrs" : " / month";

  return `₹${formatted}${suffix}`;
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
 * @param {import("../../api/profile.api").UnlockedProfile} profile
 * @returns {string}
 */
function buildAboutIntro(profile) {
  const name = profile.codename;

  if (typeof profile.army_regime === "string" && profile.army_regime.trim()) {
    return `${name} is a vetted WENS FORCE provider with verified training and operational background.`;
  }

  return `${name} is a vetted WENS FORCE service provider.`;
}

/**
 * @typedef {{ label: string; values: string[]; icon: keyof typeof Ionicons.glyphMap }} AboutDomainField
 */

/**
 * @param {import("../../api/profile.api").UnlockedProfile} profile
 * @returns {AboutDomainField[]}
 */
function buildAboutDomainFields(profile) {
  /** @type {AboutDomainField[]} */
  const fields = [];

  if (typeof profile.gender === "string" && profile.gender.trim()) {
    fields.push({
      label: "Gender",
      values: [profile.gender.trim()],
      icon: "person-outline",
    });
  }

  const languages = getSpokenLanguages(profile.languages);
  if (languages.length > 0) {
    fields.push({
      label: "Languages",
      values: languages,
      icon: "language-outline",
    });
  }

  if (typeof profile.army_regime === "string" && profile.army_regime.trim()) {
    fields.push({
      label: "Background",
      values: [profile.army_regime.trim()],
      icon: "shield-checkmark-outline",
    });
  }

  fields.push({
    label: "Service",
    values: [profile.category === "permanent" ? "Permanent" : "Event"],
    icon: "briefcase-outline",
  });

  return fields;
}

/**
 * @param {object} props
 * @param {AboutDomainField} props.field
 * @returns {import("react").ReactElement}
 */
function AboutDomainFieldRow({ field }) {
  return (
    <View className="gap-2 border-b border-neutral-200 py-3 last:border-b-0">
      <View className="flex-row items-center gap-2">
        <Ionicons name={field.icon} size={15} color="#F5B400" />
        <Text className="text-[11px] font-bold uppercase tracking-wider text-muted">
          {field.label}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {field.values.map((value) => (
          <View
            key={`${field.label}-${value}`}
            className="rounded-lg border border-primary/40 bg-[#FFFFFF] px-3 py-1.5"
          >
            <Text className="text-sm font-bold text-primary">{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * @param {string} skill
 * @returns {keyof typeof Ionicons.glyphMap}
 */
function skillIcon(skill) {
  const normalized = skill.toLowerCase();

  if (normalized.includes("armed")) return "shield-half-outline";
  if (normalized.includes("vip") || normalized.includes("protection")) {
    return "star-outline";
  }
  if (normalized.includes("surveillance") || normalized.includes("intel")) {
    return "eye-outline";
  }
  if (normalized.includes("transport") || normalized.includes("convoy")) {
    return "car-outline";
  }
  if (normalized.includes("medical") || normalized.includes("first aid")) {
    return "medkit-outline";
  }

  return "ribbon-outline";
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @returns {import("react").ReactElement}
 */
function StatCard({ label, value }) {
  return (
    <View className="flex-1 items-center rounded-xl border border-neutral-200 bg-[#FFFFFF] px-1 py-2.5">
      <Text className="text-base font-bold text-primary">{value}</Text>
      <Text className="mt-0.5 text-[9px] font-bold tracking-wider text-muted">
        {label}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.label
 * @returns {import("react").ReactElement}
 */
function InfoChip({ icon, label }) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FFFFFF] px-2.5 py-1">
      <Ionicons name={icon} size={12} color="#9CA3AF" />
      <Text className="text-[10px] font-semibold uppercase tracking-wide text-foreground">
        {label}
      </Text>
    </View>
  );
}

/**
 * @param {object} props
 * @param {ProfileTab} props.active
 * @param {(tab: ProfileTab) => void} props.onChange
 * @returns {import("react").ReactElement}
 */
function ProfileTabs({ active, onChange }) {
  /** @type {{ id: ProfileTab; label: string }[]} */
  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "photos", label: "Photos" },
    { id: "packages", label: "Packages" },
  ];

  return (
    <View className="flex-row border-b border-neutral-200">
      {tabs.map((tab) => {
        const isActive = tab.id === active;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => onChange(tab.id)}
            className="flex-1 items-center pb-2 pt-0.5 active:opacity-80"
          >
            <Text
              className={`text-xs font-semibold ${
                isActive ? "text-primary" : "text-muted"
              }`}
            >
              {tab.label}
            </Text>
            {isActive ? (
              <View className="absolute bottom-0 h-0.5 w-10 rounded-full bg-primary" />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * @param {object} props
 * @param {import("../../api/profile.api").UnlockedProfile} props.profile
 * @param {string} props.locationLabel
 * @param {string} [props.routeCategory] - from bodyguard listing (`event` | `permanent`)
 * @param {boolean} [props.disableBooking] - admin accounts cannot book
 * @param {(() => void)|null} [props.onNeedAssistance] - logged-in client WhatsApp assist
 * @param {(() => void)|null} [props.onAddToWishlist] - logged-in client; opens the add-to-wishlist details
 * @param {boolean} [props.inWishlist] - this profile already has a wishlist line
 * @param {boolean} [props.wishlistBusy] - a wishlist write is in flight
 * @param {(() => void)|null} [props.onRemoveFromWishlist]
 * @param {(() => void)|null} [props.onEdit] - admin-only edit action
 * @param {boolean} [props.showGst] - admin profile view shows the stored GST choice
 * @param {(() => void)|null} [props.onBack] - overrides the default history back
 * @returns {import("react").ReactElement}
 */
export default function UnlockedProfileView({
  profile,
  locationLabel,
  routeCategory,
  disableBooking = false,
  onNeedAssistance = null,
  onAddToWishlist = null,
  inWishlist = false,
  wishlistBusy = false,
  onRemoveFromWishlist = null,
  onEdit = null,
  showGst = false,
  onBack = null,
}) {
  const router = useRouter();
  const loggedIn = useSelector(selectIsLoggedIn);
  const isWideLayout = useIsWideAppLayout();
  const scrollBottomPadding = nestedHomeStickyFooterScrollPadding(56);
  const wideScrollBottomPadding = nestedHomeStickyFooterScrollPadding(12);
  const [activeTab, setActiveTab] = useState(/** @type {ProfileTab} */ ("overview"));
  const [photoUrl, setPhotoUrl] = useState(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [galleryImages, setGalleryImages] = useState([]);
  const [photoAspectRatio, setPhotoAspectRatio] = useState(null);
  const [watermarkText, setWatermarkText] = useState("");
  /** @type {[{ uri: string; title: string }|null, import("react").Dispatch<import("react").SetStateAction<{ uri: string; title: string }|null>>]} */
  const [previewImage, setPreviewImage] = useState(null);

  const bookingCategory = resolveBookingCategory(routeCategory);

  const displayName =
    (typeof profile.codename === "string" && profile.codename.trim()) || "Profile";
  const height = formatHeight(profile.physique);
  const rate = formatRate(profile.price, bookingCategory);
  const taxLabel = showGst ? gstLabel(readGst(profile)) : "";
  const locationChip =
    locationLabel?.trim()?.toUpperCase() || "LOCATION TBD";
  const isOccupied =
    String(profile.status ?? "").trim().toLowerCase() === "occupied";

  const skills = useMemo(() => {
    if (!Array.isArray(profile.skills)) return [];
    return profile.skills.filter(
      (skill) => typeof skill === "string" && skill.trim(),
    );
  }, [profile.skills]);

  const statExperience = profile.experience?.trim() || "—";
  const statSkills = skills.length > 0 ? String(skills.length) : "—";
  const statCategory =
    profile.category === "permanent" ? "PERM" : "EVENT";

  const aboutIntro = buildAboutIntro(profile);
  const aboutDomainFields = buildAboutDomainFields(profile);
  const aboutAvailabilityText =
    profile.category === "event"
      ? "Available for event assignments, secure transport, and short-notice deployments with flexible packages."
      : "Available for long-term assignments integrated into your daily routine and schedule.";

  useEffect(() => {
    if (!loggedIn) {
      setWatermarkText("");
      return;
    }

    let cancelled = false;

    async function loadClientWatermark() {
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

    void loadClientWatermark();

    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  // Profile photo and gallery are S3 keys (older rows may still be http URLs).
  // Same resolution as blurred photos: key -> POST /s3/image-url -> presigned URL.
  useEffect(() => {
    let cancelled = false;
    const raw =
      typeof profile.photo_url === "string" ? profile.photo_url.trim() : "";

    if (!raw) {
      setPhotoUrl(null);
      setPhotoLoading(false);
      return undefined;
    }

    setPhotoLoading(true);

    async function loadPhoto() {
      try {
        const url = await getUnblurredBodyguardPhotoUrl(raw);
        if (!cancelled) setPhotoUrl(url);
      } catch {
        if (!cancelled) setPhotoUrl(null);
      } finally {
        if (!cancelled) setPhotoLoading(false);
      }
    }

    void loadPhoto();

    return () => {
      cancelled = true;
    };
  }, [profile.id, profile.photo_url]);

  useEffect(() => {
    let cancelled = false;
    const items = Array.isArray(profile.images) ? profile.images : [];

    async function loadGallery() {
      const resolved = [];

      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const source = bodyguardPhotoKey(item.key) || bodyguardPhotoKey(item.url);
        if (!source) continue;

        try {
          const signed = await resolveImageUrl(source);
          if (signed) {
            resolved.push({ ...item, url: signed });
          }
        } catch {
          // Skip a photo that cannot be signed; the rest of the gallery still shows.
        }
      }

      if (!cancelled) setGalleryImages(resolved);
    }

    void loadGallery();

    return () => {
      cancelled = true;
    };
  }, [profile.id, profile.images]);


  useEffect(() => {
    if (!photoUrl) {
      setPhotoAspectRatio(null);
      return;
    }

    let cancelled = false;

    Image.getSize(
      photoUrl,
      (width, height) => {
        if (cancelled || width <= 0 || height <= 0) return;
        setPhotoAspectRatio(width / height);
      },
      () => {
        if (!cancelled) setPhotoAspectRatio(1);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [photoUrl]);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${displayName} — View on WENS FORCE.`,
      });
    } catch {
      Toast.show({
        type: "error",
        text1: "Could not share profile",
      });
    }
  };

  const handleBookNow = () => {
    if (isOccupied || disableBooking) {
      return;
    }

    router.push({
      pathname: BOOKING_CREATE_PATH,
      params: {
        profileId: profile.id,
        profileName: profile.codename,
        category: bookingCategory,
        listingCategory: bookingCategory,
        price:
          typeof profile.price === "number" ? String(profile.price) : "",
        locationLabel: locationLabel?.trim() || "",
        photoKey: bodyguardPhotoKey(profile.photo_url) ?? "",
        experience:
          typeof profile.experience === "string" ? profile.experience.trim() : "",
      },
    });
  };

  /**
   * @param {boolean} [withWatermark]
   * @returns {import("react").ReactElement}
   */
  const renderGalleryPhoto = (withWatermark = false) => {
    const frameWidth = photoAspectRatio
      ? GALLERY_TAB_PHOTO_HEIGHT * photoAspectRatio
      : GALLERY_TAB_PHOTO_HEIGHT;

    return (
      <View
        className="relative overflow-hidden rounded-xl"
        style={[photoStyles.galleryFrame, { width: frameWidth }]}
      >
        {photoUrl ? (
          <Image
            key={photoUrl}
            source={{ uri: photoUrl }}
            style={photoStyles.profilePhoto}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={photoStyles.fill} className="items-center justify-center">
            {photoLoading ? (
              <BubbleBufferLoader />
            ) : (
              <Ionicons name="person" size={40} color="#9CA3AF" />
            )}
          </View>
        )}

        {withWatermark ? <ProfilePhotoWatermarks text={watermarkText} /> : null}
      </View>
    );
  };

  /**
   * @param {boolean} wideColumn
   * @returns {import("react").ReactElement}
   */
  const renderHeroPhotoSection = (wideColumn) => (
    <View
      collapsable={false}
      className="relative overflow-hidden rounded-2xl bg-[#0C0B09]"
      style={wideColumn ? photoStyles.wideHero : photoStyles.compactHero}
    >
      {photoUrl ? (
        <View
          collapsable={false}
          style={photoStyles.heroPhotoInset}
          pointerEvents="none"
        >
          <Image
            key={photoUrl}
            source={{ uri: photoUrl }}
            style={photoStyles.profilePhoto}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          <ProfilePhotoWatermarks text={watermarkText} />
        </View>
      ) : (
        <View
          collapsable={false}
          style={photoStyles.heroLayer}
          className="items-center justify-center bg-[#0C0B09]"
          pointerEvents="none"
        >
          {photoLoading ? (
            <BubbleBufferLoader />
          ) : (
            <Ionicons name="person" size={64} color="#9CA3AF" />
          )}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View profile photo"
        disabled={!photoUrl}
        onPress={() => {
          if (photoUrl) setPreviewImage({ uri: photoUrl, title: "Profile photo" });
        }}
        style={photoStyles.heroLayer}
        className="active:opacity-95"
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={() => {
          if (onBack) {
            onBack();
            return;
          }
          router.back();
        }}
        style={{ top: 12 }}
        className="absolute left-3 z-10 h-10 w-10 items-center justify-center rounded-full bg-black/45 active:opacity-80"
      >
        <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share profile"
        onPress={() => void handleShare()}
        style={{ top: 12 }}
        className="absolute right-3 z-10 h-10 w-10 items-center justify-center rounded-full bg-black/45 active:opacity-80"
      >
        <Ionicons name="share-social-outline" size={20} color="#FFFFFF" />
      </Pressable>
    </View>
  );

  const profileTitleSection = (
    <>
      <Text
        className={`font-bold tracking-wide text-foreground ${
          isWideLayout ? "text-2xl" : "text-xl"
        }`}
      >
        {displayName.toUpperCase()}
      </Text>
      <View className={`flex-row flex-wrap gap-2 ${isWideLayout ? "mt-2.5" : "mt-2"}`}>
        {height ? <InfoChip icon="resize-outline" label={height} /> : null}
        <InfoChip icon="location-outline" label={locationChip} />
      </View>
    </>
  );

  const profileTabPanels = (
    <>
        {activeTab === "overview" ? (
          <View className="mt-3 gap-3">
            <View
              className={`flex-row items-center gap-2 self-start rounded-full border px-3 py-1.5 ${
                isOccupied
                  ? "border-[#EF4444]/40 bg-[#EF4444]/10"
                  : "border-[#22C55E]/40 bg-[#22C55E]/10"
              }`}
            >
              <Ionicons
                name={isOccupied ? "close-circle-outline" : "calendar-outline"}
                size={12}
                color={isOccupied ? "#EF4444" : "#22C55E"}
              />
              <Text
                className={`text-[10px] font-bold uppercase tracking-wide ${
                  isOccupied ? "text-[#EF4444]" : "text-[#22C55E]"
                }`}
              >
                {isOccupied ? "Occupied" : "Available"}
              </Text>
            </View>

            <View className="flex-row gap-2">
              <StatCard label="EXPERIENCE" value={statExperience} />
              <StatCard label="SKILLS" value={statSkills} />
              <StatCard label="TYPE" value={statCategory} />
            </View>

            <View className="relative overflow-hidden rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
              <Ionicons
                name="finger-print-outline"
                size={40}
                color="rgba(245, 180, 0, 0.12)"
                style={{ position: "absolute", right: 8, top: 8 }}
              />
              <View className="mb-2 flex-row items-center gap-2">
                <Ionicons name="document-text-outline" size={16} color="#F5B400" />
                <Text className="text-sm font-bold text-foreground">About</Text>
              </View>
              <Text className="text-xs leading-5 text-muted">{aboutIntro}</Text>

              {aboutDomainFields.length > 0 ? (
                <View className="mt-4 rounded-xl border border-neutral-200 bg-[#FFFFFF] px-3">
                  {aboutDomainFields.map((field) => (
                    <AboutDomainFieldRow key={field.label} field={field} />
                  ))}
                </View>
              ) : null}

              <Text className="mt-3 text-xs leading-5 text-muted">
                {aboutAvailabilityText}
              </Text>
            </View>

            {skills.length > 0 ? (
              <View className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Ionicons name="ribbon-outline" size={16} color="#F5B400" />
                  <Text className="text-sm font-bold text-foreground">Skills</Text>
                </View>

                <View className="flex-row flex-wrap gap-2">
                  {skills.map((skill) => (
                    <View
                      key={skill}
                      className="flex-row items-center gap-2 rounded-lg border border-neutral-200 bg-[#FFFFFF] px-2.5 py-2"
                    >
                      <Ionicons name={skillIcon(skill)} size={14} color="#F5B400" />
                      <Text
                        className="text-xs font-semibold text-foreground"
                        numberOfLines={1}
                      >
                        {skill}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {onNeedAssistance ? (
              <Text className="text-xs leading-5 text-muted">
                Need assistance with this profile?{" "}
                <Text
                  accessibilityRole="link"
                  onPress={onNeedAssistance}
                  className="text-xs font-semibold text-primary"
                >
                  Message us on WhatsApp
                </Text>
              </Text>
            ) : null}
          </View>
        ) : null}

        {activeTab === "photos" ? (
          <View className="mt-3 gap-2">
            <Text className="text-xs text-muted">
              Verified profile photo from WENS FORCE onboarding.
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={!photoUrl}
              onPress={() => {
                if (photoUrl) setPreviewImage({ uri: photoUrl, title: "Profile photo" });
              }}
              className="active:opacity-90"
            >
              {renderGalleryPhoto(true)}
            </Pressable>

            {galleryImages.length > 0 ? (
              <View className="mt-2 gap-3">
                {["Personal Photo", "Work Photo"].map((category) => {
                  const items = galleryImages.filter(
                    (item) => item.category === category,
                  );
                  if (items.length === 0) return null;

                  return (
                    <View key={category} className="gap-2">
                      <Text className="text-sm font-bold text-foreground">
                        {category}s
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8 }}
                      >
                        {items.map((item) => (
                          <Pressable
                            key={item.url}
                            accessibilityRole="button"
                            accessibilityLabel={`View ${category}`}
                            onPress={() =>
                              setPreviewImage({ uri: item.url, title: category })
                            }
                            className="relative overflow-hidden rounded-xl active:opacity-90"
                            style={{
                              width: GALLERY_TAB_PHOTO_HEIGHT,
                              height: GALLERY_TAB_PHOTO_HEIGHT,
                            }}
                          >
                            <Image
                              source={{ uri: item.url }}
                              style={photoStyles.fill}
                              resizeMode="cover"
                              accessibilityIgnoresInvertColors
                            />
                            <ProfilePhotoWatermarks text={watermarkText} />
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {activeTab === "packages" ? (
          <View className="mt-3 gap-3">
            <View className="rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
              <Text className="text-sm font-bold text-foreground">Service type</Text>
              <Text className="mt-1 text-xs capitalize text-muted">
                {bookingCategory === "permanent"
                  ? "Permanent assignment"
                  : "Event-based service"}
              </Text>
            </View>

            {rate ? (
              <View className="rounded-xl border border-primary/30 bg-[#FFFFFF] p-3">
                <Text className="text-[10px] font-bold tracking-wider text-muted">
                  STANDARD RATE
                </Text>
                <Text className="mt-1 text-xl font-bold text-primary">{rate}</Text>
                {taxLabel ? (
                  <Text className="mt-1 text-xs text-muted">{taxLabel}</Text>
                ) : null}
              </View>
            ) : null}

            <View className="rounded-xl border border-neutral-200 bg-[#FFFFFF] p-3">
              <Text className="text-sm font-bold text-foreground">
                {bookingCategory === "event" ? "Event packages" : "Engagement options"}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-muted">
                {bookingCategory === "event"
                  ? "8, 12, and 24 hour packages scaled from the 8-hour rate. Secure transport and venue coverage available on request."
                  : "Monthly billing with dedicated assignment. Ideal for families and executives requiring continuous coverage."}
              </Text>
              {typeof profile.credit === "number" && profile.credit > 0 ? (
                <Text className="mt-3 text-xs text-muted">
                  Profile unlock cost: {profile.credit} credit
                  {profile.credit === 1 ? "" : "s"} (already applied).
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
    </>
  );

  const bookingFooter = (
    <View
      className={`flex-row items-center gap-3 border-t border-neutral-200 bg-[#FFFFFF] py-3 ${
        isWideLayout ? "px-0" : "px-3"
      }`}
      style={{ backgroundColor: PAGE_BG }}
    >
      <View className="min-w-0 flex-1">
        <Text className="text-[9px] font-bold tracking-wider text-muted">
          STANDARD RATE
        </Text>
        <Text className="mt-0.5 text-lg font-bold text-primary" numberOfLines={1}>
          {rate ?? "On request"}
        </Text>
        {taxLabel ? (
          <Text className="mt-0.5 text-[11px] text-muted" numberOfLines={1}>
            {taxLabel}
          </Text>
        ) : null}
      </View>

      {onAddToWishlist && !disableBooking && !isOccupied ? (
        inWishlist ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove from wishlist"
            disabled={wishlistBusy}
            onPress={onRemoveFromWishlist ?? undefined}
            className={`h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-100 active:opacity-80 ${
              wishlistBusy ? "opacity-60" : ""
            }`}
          >
            <Ionicons name="remove" size={20} color="#171717" />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add to wishlist"
            disabled={wishlistBusy}
            onPress={onAddToWishlist}
            className={`flex-row items-center gap-1.5 rounded-xl border border-primary px-4 py-2.5 active:opacity-80 ${
              wishlistBusy ? "opacity-60" : ""
            }`}
          >
            <Ionicons name="heart-outline" size={16} color="#F5B400" />
            <Text className="text-sm font-bold text-primary">Wishlist</Text>
          </Pressable>
        )
      ) : null}

      {onEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={onEdit}
          className="flex-row items-center gap-1.5 rounded-xl border border-primary px-4 py-2.5 active:opacity-80"
        >
          <Ionicons name="create-outline" size={16} color="#F5B400" />
          <Text className="text-sm font-bold text-primary">Edit</Text>
        </Pressable>
      ) : null}

      {disableBooking ? null : isOccupied ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Occupied"
          accessibilityState={{ disabled: true }}
          disabled
          pointerEvents="none"
          className="rounded-xl bg-[#6B7280] px-6 py-2.5 opacity-70"
        >
          <Text className="text-sm font-bold text-white">Occupied</Text>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Book Now"
          onPress={handleBookNow}
          className="rounded-xl bg-primary px-6 py-2.5 active:opacity-90"
        >
          <Text className="text-sm font-bold text-black">Book Now</Text>
        </Pressable>
      )}
    </View>
  );

  const rootLayoutStyle = {
    backgroundColor: PAGE_BG,
  };

  return (
    <View
      className="min-h-0 min-w-0 w-full flex-1 bg-[#FFFFFF]"
      style={rootLayoutStyle}
    >
      {isWideLayout ? (
        <View className="min-h-0 min-w-0 w-full flex-1 flex-row gap-4">
          <View style={photoStyles.widePhotoColumn} className="min-h-0 py-0">
            {renderHeroPhotoSection(true)}
          </View>

          <View className="min-h-0 min-w-0 flex-1">
            <ScrollView
              className="flex-1 bg-[#FFFFFF]"
              style={{ backgroundColor: PAGE_BG }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: wideScrollBottomPadding,
                backgroundColor: PAGE_BG,
                flexGrow: 1,
              }}
            >
              {profileTitleSection}

              <View className="mt-3">
                <ProfileTabs active={activeTab} onChange={setActiveTab} />
              </View>

              {profileTabPanels}
            </ScrollView>

            {bookingFooter}
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1 bg-[#FFFFFF]"
            style={{ backgroundColor: PAGE_BG }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: 12,
              paddingBottom: scrollBottomPadding,
              backgroundColor: PAGE_BG,
            }}
          >
            <View className="px-3">
              <View className="my-3">
                {renderHeroPhotoSection(false)}
              </View>
              {profileTitleSection}
            </View>

            <View className="mt-3 px-3">
              <ProfileTabs active={activeTab} onChange={setActiveTab} />
            </View>

            <View className="px-3">{profileTabPanels}</View>
          </ScrollView>

          {bookingFooter}
        </>
      )}

      <ProfilePhotoPreviewModal
        visible={previewImage !== null}
        uri={previewImage?.uri}
        watermarkText={watermarkText}
        title={previewImage?.title ?? "Profile photo"}
        onClose={() => setPreviewImage(null)}
      />
    </View>
  );
}
