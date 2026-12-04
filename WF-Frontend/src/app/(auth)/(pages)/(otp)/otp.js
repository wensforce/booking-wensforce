import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ScreenContainer from "../../../../components/layout/ScreenContainer";

/**
 * Native OTP placeholder — verification is handled inline on the login screen.
 *
 * @returns {import("react").ReactElement}
 */
export default function OtpScreen() {
  return (
    <ScreenContainer className="items-center justify-center">
      <SafeAreaView className="flex-1">
        <Text className="text-foreground">OTP</Text>
      </SafeAreaView>
    </ScreenContainer>
  );
}
