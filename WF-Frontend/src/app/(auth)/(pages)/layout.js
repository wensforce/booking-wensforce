import { Stack } from "expo-router";
import { themeColors } from "../../../lib/theme";
/**
 * Layout for auth route group screens (getStarted, login, otp, location).
 *
 * @returns {import("react").ReactElement}
 */
export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: themeColors.background },
      }}
    />
  );
}
