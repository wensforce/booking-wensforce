import { Ionicons } from "@expo/vector-icons";
import { Link, useSegments } from "expo-router";
import { Pressable, Text, View } from "react-native";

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
    href: "/(main)/(tabs)/profile",
    name: "profile",
    label: "Profile",
    icon: "person-outline",
    activeIcon: "person",
  },
];

const ACTIVE_COLOR = "#F5B400";
const INACTIVE_COLOR = "#9CA3AF";

/**
 * Web top navigation links shown below the app header.
 *
 * @returns {import("react").ReactElement}
 */
export default function WebAppNav() {
  const segments = useSegments();
  const current = segments[segments.length - 1] ?? "home";

  return (
    <View
      style={{
        backgroundColor: "#FFFFFF",
        borderBottomWidth: 1,
        borderBottomColor: "rgba(0, 0, 0, 0.06)",
      }}
    >
      <View className="mx-auto flex w-full max-w-6xl flex-row items-center justify-center gap-1 px-8 py-3">
        {NAV_ITEMS.map((item) => {
          const onProfileTab = segments.includes("(profile)");
          const isFocused =
            item.name === "home"
              ? !onProfileTab &&
                (current === "(tabs)" ||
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
                  current === "gourmetChefType")
              : item.name === "profile"
                ? onProfileTab || current === "profile"
                : current === item.name;

          return (
            <Link key={item.name} href={item.href} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={item.label}
                className={`flex-row items-center gap-2 rounded-full px-4 py-2 active:opacity-80 ${
                  isFocused ? "bg-primary/15" : ""
                }`}
              >
                <Ionicons
                  name={isFocused ? item.activeIcon : item.icon}
                  size={16}
                  color={isFocused ? ACTIVE_COLOR : INACTIVE_COLOR}
                />
                <Text
                  className="text-sm font-semibold"
                  style={{ color: isFocused ? ACTIVE_COLOR : INACTIVE_COLOR }}
                >
                  {item.label}
                </Text>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </View>
  );
}
