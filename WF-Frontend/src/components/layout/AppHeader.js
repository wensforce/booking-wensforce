import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter, useSegments } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../app/store/slices/auth.slice";
import WensForceLogo from "../brand/WensForceLogo";
import { useWishlistCount } from "../../hooks/useWishlistCount";
import { useOpenSignIn } from "../../lib/authReturn";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import Toast from "../../lib/toast";
import { openSupportWhatsApp } from "../../utils/whatsapp";
import HelpAssistancePrompt from "./HelpAssistancePrompt";

const HOME_HREF = "/(main)/(tabs)/home";
const WISHLIST_HREF = "/(main)/(tabs)/wishlist";

/** Cream header background from the brand mockup. */
const HEADER_BG = "#F8F3EA";
const ICON_BUTTON_SIZE = 44;
const HEADER_BAR_HEIGHT = 56;
const ICON_COLOR = "#171717";

const brandSerif =
  Platform.select({
    web: 'Georgia, "Times New Roman", Times, serif',
    ios: "Georgia",
    default: "serif",
  }) ?? "serif";

/**
 * @returns {import("react").ReactElement}
 */
function SignInLink() {
  const openSignIn = useOpenSignIn();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign in"
      hitSlop={8}
      onPress={openSignIn}
      className="active:opacity-80"
      style={styles.signInButton}
    >
      <Text style={styles.signInText}>Sign in</Text>
    </Pressable>
  );
}

/**
 * Header icon control (wishlist). Background stays transparent.
 *
 * @param {object} props
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.accessibilityLabel
 * @param {() => void} [props.onPress]
 * @param {number} [props.badge]
 * @returns {import("react").ReactElement}
 */
function HeaderIconButton({ icon, accessibilityLabel, onPress, badge = 0 }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        badge > 0 ? `${accessibilityLabel}, ${badge} items` : accessibilityLabel
      }
      onPress={onPress}
      hitSlop={4}
      className="active:opacity-80"
      style={styles.iconButton}
    >
      <Ionicons name={icon} size={22} color={ICON_COLOR} />
      {badge > 0 ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Fixed app header — wishlist; logo + spaced WENS FORCE.
 *
 * @returns {import("react").ReactElement}
 */
export default function AppHeader() {
  const isWideLayout = useIsWideAppLayout();
  const router = useRouter();
  const segments = useSegments();
  const wishlistCount = useWishlistCount();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const showSignIn = sessionReady && !loggedIn;
  const onWishlist = segments[segments.length - 1] === "wishlist";
  const wishlistIcon = onWishlist ? "heart" : "heart-outline";
  const openWishlist = () => router.push(WISHLIST_HREF);
  const [helpOpen, setHelpOpen] = useState(false);

  const confirmHelp = () => {
    setHelpOpen(false);
    void openSupportWhatsApp().catch((error) => {
      Toast.show({
        type: "error",
        text1: "Could not open WhatsApp",
        text2:
          error instanceof Error && error.message
            ? error.message
            : "Set EXPO_PUBLIC_WHATSAPP_NUMBER and try again.",
      });
    });
  };

  const helpControl = (
    <HeaderIconButton
      icon="chatbubbles-outline"
      accessibilityLabel="Help"
      onPress={() => setHelpOpen(true)}
    />
  );

  const wishlistControl = showSignIn ? (
    <SignInLink />
  ) : (
    <HeaderIconButton
      icon={wishlistIcon}
      accessibilityLabel="Wishlist"
      badge={wishlistCount}
      onPress={openWishlist}
    />
  );

  const brandLink = (
    <Link href={HOME_HREF} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Go to home"
        className="flex-row items-center active:opacity-80"
        style={{ gap: 10 }}
      >
        <WensForceLogo size={36} minSize={36} maxSize={36} />

        <View className="flex-row items-baseline">
          <Text
            className="text-[17px] font-bold tracking-[0.06em] text-neutral-900"
            style={{ fontFamily: brandSerif }}
          >
            WENS
          </Text>
          <Text
            className="text-[17px] font-bold tracking-[0.06em] text-primary"
            style={{ fontFamily: brandSerif, marginLeft: 10 }}
          >
            FORCE
          </Text>
        </View>
      </Pressable>
    </Link>
  );

  const compactBar = (
    <View style={styles.compactBar}>
      <View style={styles.compactSide} />

      <View pointerEvents="box-none" style={styles.brandCenter}>
        {brandLink}
      </View>

      <View style={styles.compactSide}>
        {showSignIn ? <SignInLink /> : helpControl}
      </View>
    </View>
  );

  const wideBar = (
    <View
      className="mx-auto w-full max-w-6xl flex-row items-center justify-between px-8"
      style={styles.bar}
    >
      {brandLink}
      <View className="flex-row items-center">
        {wishlistControl}
        {showSignIn ? null : helpControl}
      </View>
    </View>
  );

  return (
    <View
      className="border-b border-black/10"
      style={{ backgroundColor: HEADER_BG }}
    >
      <SafeAreaView edges={["top"]} style={{ backgroundColor: HEADER_BG }}>
        {isWideLayout ? wideBar : compactBar}
      </SafeAreaView>
      <HelpAssistancePrompt
        visible={helpOpen}
        onClose={() => setHelpOpen(false)}
        onConfirm={confirmHelp}
      />
    </View>
  );
}

const COMPACT_SIDE_WIDTH = 76;

const styles = StyleSheet.create({
  bar: {
    height: HEADER_BAR_HEIGHT,
  },
  compactBar: {
    width: "100%",
    height: HEADER_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  compactSide: {
    width: COMPACT_SIDE_WIDTH,
    height: HEADER_BAR_HEIGHT,
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 1,
  },
  brandCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    height: HEADER_BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  signInButton: {
    height: HEADER_BAR_HEIGHT,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  signInText: {
    color: ICON_COLOR,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  iconButton: {
    width: ICON_BUTTON_SIZE,
    height: ICON_BUTTON_SIZE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5B400",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
    color: "#171717",
  },
});
