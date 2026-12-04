import { Ionicons } from "@expo/vector-icons";
import { Link, useSegments } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../app/store/slices/auth.slice";
import { useWishlistCount } from "../../hooks/useWishlistCount";
import { useOpenSignIn } from "../../lib/authReturn";
import {
  useIsWideAppLayout,
  wideContentColumnStyle,
} from "../../lib/useIsWideAppLayout";
import Toast from "../../lib/toast";
import { openSupportWhatsApp } from "../../utils/whatsapp";
import AppHeader from "./AppHeader";
import HelpAssistancePrompt from "./HelpAssistancePrompt";
import WensForceLogo from "../brand/WensForceLogo";

/** @type {{ href: string; name: string; label: string; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }[]} */
const NAV_ITEMS = [
  {
    href: "/(main)/(tabs)/home",
    name: "home",
    label: "Home",
    icon: "home-outline",
    activeIcon: "home",
  },
  {
    href: "/(main)/(tabs)/bookings",
    name: "bookings",
    label: "Bookings",
    icon: "calendar-outline",
    activeIcon: "calendar",
  },
  {
    href: "/(main)/(tabs)/credits",
    name: "credits",
    label: "Credits",
    icon: "wallet-outline",
    activeIcon: "wallet",
  },
  {
    href: "/(main)/(tabs)/wishlist",
    name: "wishlist",
    label: "Wishlist",
    icon: "heart-outline",
    activeIcon: "heart",
  },
];

const HOME_HREF = "/(main)/(tabs)/home";

const HEADER_BG = "#0B0B0B";
const ACTIVE_COLOR = "#F5B400";
const INACTIVE_COLOR = "#A3A3A3";

/**
 * @param {string} current
 * @param {boolean} onProfileTab
 * @returns {boolean}
 */
function isHomeFlowActive(current, onProfileTab) {
  if (onProfileTab) return false;

  return (
    current === "(tabs)" ||
    current === "home" ||
    current === "bodyguardType" ||
    current === "bodyguard.listing" ||
    current === "admin-bodyguards" ||
    current === "admin.listing.page" ||
    current === "admin.product.identifier" ||
    current === "admin-bodyguard" ||
    current === "unlocked.profile" ||
    current === "bodyguard.profile" ||
    current === "booking.create" ||
    current === "carType" ||
    current === "car.listing" ||
    current === "car.view" ||
    current === "securityGuardType" ||
    current === "gourmetChefType"
  );
}

/**
 * @param {object} props
 * @param {boolean} props.isFocused
 * @param {boolean} [props.compact=false]
 * @returns {import("react").ReactElement}
 */
function NavUnderline({ isFocused, compact = false }) {
  return (
    <View
      className={`${compact ? "mt-0" : "mt-1.5"} h-0.5 w-full rounded-full ${
        isFocused ? "bg-primary" : "bg-transparent"
      }`}
    />
  );
}

/**
 * Unified top bar — inline nav and wishlist on large screens, compact header on phone / tablet.
 *
 * @returns {import("react").ReactElement}
 */
export default function WideAppHeader() {
  const segments = useSegments();
  const current = segments[segments.length - 1] ?? "home";
  const { width: windowWidth } = useWindowDimensions();
  const isWideLayout = useIsWideAppLayout();
  const wishlistCount = useWishlistCount();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const showSignIn = sessionReady && !loggedIn;
  const openSignIn = useOpenSignIn();
  const navItems = showSignIn
    ? NAV_ITEMS.filter((item) => item.name !== "wishlist")
    : NAV_ITEMS;

  /** Laptop / desktop: inline nav. Phone / iPad: logo only; tabs below. */
  const useInlineNav = isWideLayout;
  const isTightHeader = !useInlineNav || windowWidth < 480;
  const logoSize = useInlineNav ? (windowWidth < 480 ? 32 : 36) : 26;
  const headerPadY = isTightHeader ? "py-2" : "py-2.5";
  const headerPadX = isTightHeader ? "px-3" : "px-4 md:px-6";
  const brandTextClass = isTightHeader
    ? "text-[10px] tracking-[0.12em]"
    : "text-xs tracking-[0.14em] md:text-sm";
  const onProfileTab = segments.includes("(profile)");
  const isHomeFlow = isHomeFlowActive(current, onProfileTab);

  const columnStyle = useMemo(
    () => (useInlineNav ? wideContentColumnStyle() : { width: "100%", maxWidth: "100%" }),
    [useInlineNav],
  );

  const isNavItemFocused = useCallback(
    (itemName) => {
      if (itemName === "home") return isHomeFlow;
      if (itemName === "profile") return onProfileTab || current === "profile";
      return current === itemName;
    },
    [current, isHomeFlow, onProfileTab],
  );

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

  const renderNavLink = (item, compact) => {
    const isFocused = isNavItemFocused(item.name);

    return (
      <Link key={item.name} href={item.href} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityState={{ selected: isFocused }}
          accessibilityLabel={item.label}
          className={`active:opacity-80 ${
            compact
              ? "flex-row items-center gap-3 rounded-xl px-3 py-3"
              : "items-center px-2 py-2 md:px-3"
          } ${compact && isFocused ? "bg-white/5" : ""}`}
        >
          <View className="flex-row items-center gap-2">
            <Ionicons
              name={isFocused ? item.activeIcon : item.icon}
              size={compact ? 18 : 16}
              color={isFocused ? ACTIVE_COLOR : INACTIVE_COLOR}
            />
            <Text
              className={`font-semibold ${compact ? "text-base" : "text-sm"}`}
              style={{ color: isFocused ? ACTIVE_COLOR : INACTIVE_COLOR }}
            >
              {item.label}
            </Text>
            {item.name === "wishlist" && wishlistCount > 0 ? (
              <View className="min-w-[18px] items-center rounded-full bg-primary px-1">
                <Text className="text-[10px] font-bold leading-[16px] text-neutral-900">
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </Text>
              </View>
            ) : null}
          </View>
          {!compact ? <NavUnderline isFocused={isFocused} /> : null}
        </Pressable>
      </Link>
    );
  };

  const headerBackground = useInlineNav ? HEADER_BG : "#FFFFFF";
  const headerBorderClass = useInlineNav
    ? "border-b border-white/10"
    : "border-b border-black/10";
  const compactBrandWensClass = "text-neutral-900";

  const brandBlock = (
    <Link href={HOME_HREF} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Go to home"
        className="shrink-0 flex-row items-center justify-center gap-1.5 active:opacity-80 md:gap-3"
      >
        <WensForceLogo size={logoSize} minSize={logoSize} maxSize={logoSize} />
        <View className="shrink-0 flex-row items-baseline">
          <Text
            className={`shrink-0 font-bold ${brandTextClass} ${
              useInlineNav ? "text-white" : compactBrandWensClass
            }`}
          >
            WENS{" "}
          </Text>
          <Text className={`shrink-0 font-bold text-primary ${brandTextClass}`}>
            FORCE
          </Text>
        </View>
      </Pressable>
    </Link>
  );

  if (!useInlineNav) {
    return (
      <View className="relative z-20">
        <AppHeader />
      </View>
    );
  }

  return (
    <View
      style={{ backgroundColor: headerBackground }}
      className={`relative z-20 ${headerBorderClass}`}
    >
      <SafeAreaView edges={["top"]} style={{ backgroundColor: headerBackground }}>
        <View className="w-full self-center" style={columnStyle}>
          <View
            className={`flex-row items-center justify-between gap-2 ${headerPadX} ${headerPadY} md:gap-4`}
          >
            <View className="min-w-0 shrink flex-row items-center gap-1.5 md:gap-3">
              {brandBlock}
            </View>

            <View className="ml-auto shrink-0 flex-row items-center gap-1">
              <View className="flex-row items-center">
                {navItems.map((item) => renderNavLink(item, false))}
                {showSignIn ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Sign in"
                    onPress={openSignIn}
                    className="items-center px-2 py-2 active:opacity-80 md:px-3"
                  >
                    <Text className="text-sm font-semibold" style={{ color: ACTIVE_COLOR }}>
                      Sign in
                    </Text>
                    <NavUnderline isFocused={false} />
                  </Pressable>
                ) : null}
                {showSignIn ? null : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Help"
                    onPress={() => setHelpOpen(true)}
                    className="items-center px-2 py-2 active:opacity-80 md:px-3"
                  >
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name="chatbubbles-outline"
                        size={16}
                        color={INACTIVE_COLOR}
                      />
                      <Text className="text-sm font-semibold" style={{ color: INACTIVE_COLOR }}>
                        Help
                      </Text>
                    </View>
                    <NavUnderline isFocused={false} />
                  </Pressable>
                )}
              </View>

              <Link href="/(main)/(tabs)/profile" asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Open profile"
                  className="h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 active:opacity-80"
                >
                  <Ionicons name="person-outline" size={18} color="#FFFFFF" />
                </Pressable>
              </Link>
            </View>
          </View>
        </View>
      </SafeAreaView>
      <HelpAssistancePrompt
        visible={helpOpen}
        onClose={() => setHelpOpen(false)}
        onConfirm={confirmHelp}
      />
    </View>
  );
}
