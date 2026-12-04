import { Stack } from "expo-router";

/**
 * Authenticated app shell — tab screens live under `(tabs)`.
 *
 * @returns {import("react").ReactElement}
 */
export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}
