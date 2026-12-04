import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getFeaturedGuestProfiles } from "../../api/guest.api";
import { getApiErrorMessage } from "../../lib/apiError";
import { getBlurredBodyguardPhotoUrl } from "../../api/s3.api";
import { useProducts } from "../../hooks/useProducts";
import { themeColors } from "../../lib/theme";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { HOME_SHELL_BACKGROUND } from "../layout/ScreenContainer";
import { BODYGUARD_TYPE_PATH } from "./homeServices";
import { ScrollEnter, useScrollEnterPlay } from "./homeScrollEnter";

const PHOTO_WIDTH = 268;
const PHOTO_HEIGHT = 356;
const PHOTO_GAP = 20;
const CARD_BORDER = "#E0BE68";
const PX_PER_SEC = 32;
const MARQUEE_STYLE_ID = "wf-featured-marquee-keyframes";

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function asHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value.trim())
    ? value.trim()
    : null;
}

/**
 * @param {Record<string, unknown>} profile
 * @returns {Promise<Record<string, unknown>|null>}
 */
async function withResolvedPhoto(profile) {
  if (!profile || profile.locked === false) return null;

  try {
    const url = await getBlurredBodyguardPhotoUrl(profile.photo_blurred_key);
    return url ? { ...profile, photo_url: url } : null;
  } catch {
    return null;
  }
}

function ensureMarqueeKeyframes() {
  if (typeof document === "undefined") return;
  if (document.getElementById(MARQUEE_STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = MARQUEE_STYLE_ID;
  style.textContent = `
    @keyframes wfFeaturedMarquee {
      from { transform: translate3d(-50%, 0, 0); }
      to { transform: translate3d(0, 0, 0); }
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {object} props
 * @param {(target: import("./homeServices").ProductTypeRoute) => void} [props.navigateToProductType]
 * @returns {import("react").ReactElement}
 */
export default function HomeFeaturedProfiles({ navigateToProductType }) {
  const { products } = useProducts();
  const [profiles, setProfiles] = useState([]);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const mounted = useRef(true);
  const sectionRef = useRef(null);
  const { play, onHostLayout } = useScrollEnterPlay(sectionRef);

  useEffect(() => {
    mounted.current = true;
    ensureMarqueeKeyframes();

    async function load() {
      try {
        const rows = await getFeaturedGuestProfiles();
        const resolved = (
          await Promise.all(
            (rows ?? []).filter(Boolean).map((row) => withResolvedPhoto(row)),
          )
        ).filter(Boolean);
        if (!mounted.current) return;
        setProfiles(resolved.slice(0, 6));
        setStatus("ready");
      } catch (error) {
        if (!mounted.current) return;
        setProfiles([]);
        setLoadError(getApiErrorMessage(error, "Could not load featured profiles."));
        setStatus("error");
      }
    }

    void load();
    return () => {
      mounted.current = false;
    };
  }, []);

  const loopProfiles = useMemo(
    () => (profiles.length > 0 ? [...profiles, ...profiles] : []),
    [profiles],
  );

  const setWidth = profiles.length * (PHOTO_WIDTH + PHOTO_GAP);
  const durationSec = Math.max(18, setWidth / PX_PER_SEC);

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
      <ScrollEnter index={0} play={play} rise>
      <View style={wideContentColumnStyle()}>
        <View className="mb-6 flex-row items-end justify-between gap-4">
          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row items-center gap-2">
              <View className="h-0.5 w-6 rounded-full bg-primary" />
              <Text className="text-xs font-bold tracking-[0.18em] text-primary">
                OUR PROFESSIONALS
              </Text>
            </View>
            <Text
              className="text-3xl font-bold text-neutral-900"
              style={{ fontStyle: "italic" }}
            >
              Featured Bodyguards
            </Text>
            <Text className="text-base text-neutral-600">
              Explore trusted professionals available in your city.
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
      </View>

      {status === "loading" ? (
        <View className="h-64 items-center justify-center">
          <BubbleBufferLoader />
        </View>
      ) : status === "error" ? (
        <View style={wideContentColumnStyle()}>
          <Text className="py-10 text-center text-neutral-500">
            {loadError ?? "Could not load featured profiles."}
          </Text>
        </View>
      ) : profiles.length === 0 ? (
        <View style={wideContentColumnStyle()}>
          <Text className="py-10 text-center text-neutral-500">
            Dummy profiles will appear here once they are available.
          </Text>
        </View>
      ) : (
        <View
          style={{
            width: "100%",
            alignSelf: "stretch",
            overflow: "hidden",
            height: PHOTO_HEIGHT,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              width: setWidth * 2,
              height: PHOTO_HEIGHT,
              animationName: "wfFeaturedMarquee",
              animationDuration: `${durationSec}s`,
              animationTimingFunction: "linear",
              animationIterationCount: "infinite",
              animation: `wfFeaturedMarquee ${durationSec}s linear infinite`,
            }}
          >
            {loopProfiles.map((profile, index) => {
              const uri = asHttpUrl(profile.photo_url);
              return (
                <Pressable
                  key={`${profile.id ?? "photo"}-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel="View bodyguard types"
                  onPress={openBodyguardTypes}
                  style={{
                    width: PHOTO_WIDTH,
                    height: PHOTO_HEIGHT,
                    marginRight: PHOTO_GAP,
                    borderRadius: 16,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: CARD_BORDER,
                    backgroundColor: "#0C0B09",
                    flexShrink: 0,
                  }}
                >
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={{ width: PHOTO_WIDTH, height: PHOTO_HEIGHT }}
                      contentFit="cover"
                      contentPosition="top"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <View className="h-full w-full items-center justify-center">
                      <Ionicons name="person" size={36} color="rgba(255,255,255,0.35)" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      </ScrollEnter>
    </View>
  );
}
