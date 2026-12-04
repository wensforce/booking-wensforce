import { Stack } from "expo-router";
import OfflineScreen from "../components/offline/OfflineScreen";

/**
 * Top-level offline route. Every other screen redirects here while the
 * client has no connection.
 *
 * @returns {import("react").ReactElement}
 */
export default function OfflineRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false, animation: "fade" }} />
      <OfflineScreen />
    </>
  );
}
