import "../../global.css";
import { colorScheme, StyleSheet, vars } from "nativewind";
import { useEffect } from "react";
import { View } from "react-native";
import { isWeb } from "../lib/platformSwitch";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider, useDispatch } from "react-redux";
import Toast, { toastConfig } from "../lib/toast";
import { themeColors, themeCssVars } from "../lib/theme";
import OfflineRedirect from "../components/offline/OfflineRedirect";
import { NetworkProvider } from "../hooks/useOnline";
import { restoreAuthSession } from "../lib/restoreAuthSession";
import { fetchCatalog } from "./store/slices/catalog.slice";
import store from "./store/store";

if (typeof StyleSheet.setFlag === "function") {
  StyleSheet.setFlag("darkMode", "class");
}

if (isWeb) {
  const originalWarn = console.warn.bind(console);
  console.warn = (...args) => {
    const message = args[0];
    if (
      typeof message === "string" &&
      message.includes("useNativeDriver") &&
      message.includes("native animated module is missing")
    ) {
      return;
    }
    originalWarn(...args);
  };
}

const lightVars = vars(themeCssVars);

/**
 * Loads the product catalog once for the whole app.
 *
 * @returns {null}
 */
function CatalogBootstrap() {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(fetchCatalog());
    void restoreAuthSession();
  }, [dispatch]);

  return null;
}

/**
 * Root app layout — wraps the app in SafeArea, navigation, and toasts.
 *
 * @returns {import("react").ReactElement}
 */
export default function RootLayout() {
  useEffect(() => {
    try {
      colorScheme.set("light");
    } catch {
      // NativeWind throws if the stylesheet is still in media mode during boot.
    }
  }, []);

  return (
    <Provider store={store}>
      <NetworkProvider>
        <CatalogBootstrap />
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            <View
              className="flex-1"
              style={[
                lightVars,
                { flex: 1, backgroundColor: themeColors.background },
              ]}
            >
              <StatusBar style="dark" />
              <OfflineRedirect />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: themeColors.background },
                }}
              />
              <Toast config={toastConfig} />
            </View>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </NetworkProvider>
    </Provider>
  );
}
