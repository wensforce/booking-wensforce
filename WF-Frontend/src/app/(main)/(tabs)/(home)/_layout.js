import { Stack, useSegments } from "expo-router";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ScreenContainer, {
  HOME_SHELL_BACKGROUND,
} from "../../../../components/layout/ScreenContainer";
import {
  homeServiceTypePopupStackOptions,
  isCompactPopupRoute,
  nestedHomeScreenInsetStyle,
  shouldHideMainTabBar,
  shouldUseNestedHomeScreenInsets,
} from "../../../../lib/homeFlowChrome";
import { useIsWideAppLayout } from "../../../../lib/useIsWideAppLayout";

/**
 * Home tab stack — nested service flows (bodyguard, car, etc.).
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeLayout() {
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const nestedHomeFlow = shouldHideMainTabBar(segments);
  const isWideLayout = useIsWideAppLayout();
  const nestedScreenInsets = isWideLayout
    ? nestedHomeFlow
    : shouldUseNestedHomeScreenInsets(segments);
  const isWideHomeRoot = isWideLayout && !nestedHomeFlow;
  const isCompactHomeRoot = !isWideLayout && !nestedScreenInsets;

  const stack = (
    <View className="min-h-0 flex-1 bg-transparent">
      <Stack
        screenOptions={({ route }) => {
          const serviceTypePopup =
            Platform.OS !== "web" &&
            !isWideLayout &&
            isCompactPopupRoute(route.name);

          return {
            headerShown: false,
            contentStyle: { flex: 1, backgroundColor: "transparent" },
            animation: isWideLayout ? "slide_from_right" : "none",
            animationDuration: isWideLayout ? 150 : 0,
            gestureEnabled: true,
            ...(serviceTypePopup ? homeServiceTypePopupStackOptions() : {}),
          };
        }}
      />
    </View>
  );

  return (
    <ScreenContainer
      transparent={nestedHomeFlow || !isWideLayout}
      shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : undefined}
      fullWidth={isWideHomeRoot}
      compactPage={isCompactHomeRoot}
      nestedCompact={nestedScreenInsets}
      nestedInsetStyle={
        nestedScreenInsets ? nestedHomeScreenInsetStyle(insets) : undefined
      }
      innerStyle={
        isWideHomeRoot
          ? { width: "100%", maxWidth: "100%", alignSelf: "stretch" }
          : undefined
      }
      className={nestedHomeFlow ? "" : "pb-0 pt-0"}
    >
      {stack}
    </ScreenContainer>
  );
}
