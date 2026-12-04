import { Redirect } from "expo-router";

/**
 * App entry — `/` opens Home.
 *
 * @returns {import("react").ReactElement}
 */
export default function Index() {
  return <Redirect href="/(main)/(tabs)/home" />;
}
