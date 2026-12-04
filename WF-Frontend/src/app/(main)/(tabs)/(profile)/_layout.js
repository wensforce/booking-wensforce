import { Stack } from "expo-router";

/** Keep the account screen under the unlocked profile so router.back() returns here. */
export const unstable_settings = {
  initialRouteName: "profile",
};

/**
 * @returns {import("react").ReactElement}
 */
export default function ProfileLayout() {
  return (
    <Stack
      initialRouteName="profile"
      screenOptions={{
        headerShown: false,
        contentStyle: { flex: 1, backgroundColor: "transparent" },
      }}
    />
  );
}
