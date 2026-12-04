import { Ionicons } from "@expo/vector-icons";
import { Tabs, useSegments } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WideAppHeader from "../../../components/layout/WideAppHeader";
import { useWishlistCount } from "../../../hooks/useWishlistCount";
import { HOME_SHELL_BACKGROUND } from "../../../components/layout/ScreenContainer";
import { shouldHideMainTabBar } from "../../../lib/homeFlowChrome";
import { themeColors } from "../../../lib/theme";
import {
  COMPACT_TAB_BAR_BODY_HEIGHT,
  useIsWideAppLayout,
} from "../../../lib/useIsWideAppLayout";

/**
 * Main app shell — desktop header nav, compact bottom tabs on phone / iPad.
 *
 * @returns {import("react").ReactElement}
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const isWideLayout = useIsWideAppLayout();
  const wishlistCount = useWishlistCount();
  const segments = useSegments();
  const nestedHomeFlow = shouldHideMainTabBar(segments);
  const showTabBar = !isWideLayout && !nestedHomeFlow;
  const tabBarBodyHeight = COMPACT_TAB_BAR_BODY_HEIGHT;
  const tabBarBottomInset = showTabBar ? Math.max(insets.bottom, 8) : 0;

  return (
    <View
      className="min-h-0 flex-1"
      style={{
        backgroundColor: isWideLayout
          ? HOME_SHELL_BACKGROUND
          : themeColors.background,
      }}
    >
      <WideAppHeader />

      <View className="min-h-0 flex-1">
        <Tabs
          initialRouteName="(home)"
          backBehavior="history"
          tabBar={showTabBar ? undefined : () => null}
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: "#F5B400",
            tabBarInactiveTintColor: "#A3A3A3",
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: "600",
              marginTop: 2,
            },
            tabBarStyle: showTabBar
              ? {
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: "#0B0B0B",
                  borderTopColor: "rgba(255,255,255,0.08)",
                  borderTopWidth: 1,
                  height: tabBarBodyHeight + tabBarBottomInset,
                  paddingTop: 6,
                  paddingBottom: tabBarBottomInset,
                }
              : { display: "none", height: 0 },
            sceneStyle: {
              backgroundColor: isWideLayout
                ? HOME_SHELL_BACKGROUND
                : themeColors.background,
            },
          }}
        >
          <Tabs.Screen
            name="(home)"
            options={{
              title: "Home",
              tabBarIcon: ({ color, focused }) => (
                <Ionicons
                  name={focused ? "home" : "home-outline"}
                  size={22}
                  color={color}
                />
              ),
              sceneStyle: {
                backgroundColor: isWideLayout
                  ? HOME_SHELL_BACKGROUND
                  : "#FFFFFF",
              },
            }}
          />
          <Tabs.Screen
            name="(bookings)/bookings"
            options={{
              title: "Bookings",
              tabBarIcon: ({ color, focused }) => (
                <Ionicons
                  name={focused ? "calendar" : "calendar-outline"}
                  size={22}
                  color={color}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="(credits)/credits"
            options={{
              title: "Credits",
              tabBarIcon: ({ color, focused }) => (
                <Ionicons
                  name={focused ? "wallet" : "wallet-outline"}
                  size={22}
                  color={color}
                />
              ),
              sceneStyle: {
                backgroundColor: isWideLayout
                  ? HOME_SHELL_BACKGROUND
                  : "#FFFFFF",
              },
            }}
          />
          <Tabs.Screen
            name="wishlist"
            options={{
              title: "Wishlist",
              tabBarBadge:
                wishlistCount > 0
                  ? wishlistCount > 99
                    ? "99+"
                    : wishlistCount
                  : undefined,
              tabBarBadgeStyle: {
                backgroundColor: "#F5B400",
                color: "#171717",
                fontSize: 10,
                fontWeight: "700",
              },
              tabBarIcon: ({ color, focused }) => (
                <Ionicons
                  name={focused ? "cart" : "cart-outline"}
                  size={22}
                  color={color}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="(profile)"
            options={{
              title: "Profile",
              tabBarIcon: ({ color, focused }) => (
                <Ionicons
                  name={focused ? "person" : "person-outline"}
                  size={22}
                  color={color}
                />
              ),
              sceneStyle: {
                backgroundColor: isWideLayout
                  ? HOME_SHELL_BACKGROUND
                  : "#FFFFFF",
              },
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}
