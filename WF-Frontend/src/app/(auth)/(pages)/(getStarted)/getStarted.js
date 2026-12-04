import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../../store/slices/auth.slice";
import DesktopPhoneOtpCard from "../../../../components/auth/DesktopPhoneOtpCard";
import WensForceLogo from "../../../../components/brand/WensForceLogo";
import ScreenContainer from "../../../../components/layout/ScreenContainer";
import { KeyboardAwareScrollView } from "../../../../lib/keyboardFieldScroll";
import Button from "../../../../components/ui/button";
import { finishAuthNavigation } from "../../../../lib/authReturn";
import { useIsWideAppLayout } from "../../../../lib/useIsWideAppLayout";

const HOME_PATH = "/(main)/(tabs)/home";

/**
 * Landing screen shown when opened from auth flow.
 *
 * @returns {import("react").ReactElement}
 */
export default function GetStartedScreen() {
  const router = useRouter();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const isWideLayout = useIsWideAppLayout();
  const widePageBg = "#FFFFFF";
  const arrivedSignedIn = useRef(/** @type {boolean | null} */ (null));
  const hasLeft = useRef(false);

  useEffect(() => {
    if (!sessionReady || hasLeft.current) return;

    if (arrivedSignedIn.current === null) {
      arrivedSignedIn.current = loggedIn;
    }

    // A login that finishes on this visit is sent back by the OTP screen.
    // This only covers opening sign-in when a session is already active.
    if (!arrivedSignedIn.current || !loggedIn) return;

    hasLeft.current = true;
    finishAuthNavigation(router);
  }, [loggedIn, router, sessionReady]);

  if (!sessionReady || loggedIn) {
    return null;
  }

  if (isWideLayout) {
    return (
      <KeyboardAwareScrollView
        className="min-h-0 flex-1"
        contentContainerClassName="grow items-center justify-center px-6 py-10"
        style={{ backgroundColor: widePageBg }}
      >
        <DesktopPhoneOtpCard />
      </KeyboardAwareScrollView>
    );
  }

  return (
    <ScreenContainer className="pb-8 pt-16">
      <SafeAreaView className="flex-1">
        <View className="flex-1 justify-between">
          <View className="flex-1 items-center justify-center px-2">
            <WensForceLogo />

            <Text className="mt-6 text-center text-2xl font-bold tracking-[0.15em] text-foreground">
              WENSFORCE
            </Text>

            <Text className="mt-3 text-center text-sm text-muted">
              Security. Redefined.
            </Text>
          </View>

          <View className="w-full gap-3">
            <Button onPress={() => router.push("/(auth)/(pages)/login")}>
              Verify Otp
            </Button>
            <Button
              variant="outline"
              onPress={() => router.push(HOME_PATH)}
            >
              Skip for now
            </Button>
          </View>
        </View>
      </SafeAreaView>
    </ScreenContainer>
  );
}
