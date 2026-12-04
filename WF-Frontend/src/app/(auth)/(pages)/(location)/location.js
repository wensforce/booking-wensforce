import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { saveLocation } from "../../../../api/auth.api";
import WensForceLogo from "../../../../components/brand/WensForceLogo";
import BubbleBufferLoader from "../../../../components/layout/BubbleBufferLoader";
import ScreenContainer from "../../../../components/layout/ScreenContainer";
import { KeyboardAwareScrollView } from "../../../../lib/keyboardFieldScroll";
import ManualLocationFields from "../../../../components/location/ManualLocationFields";
import Button from "../../../../components/ui/button";
import { fetchDeviceAddress } from "../../../../lib/deviceLocation";

/**
 * @param {"success"|"error"} type
 * @param {string} text1
 * @param {string} [text2]
 */
function showToast(type, text1, text2) {
  Toast.show({ type, text1, text2, position: "top", visibilityTime: 3000 });
}

/**
 * Native location screen — auto-detects area and saves pincode.
 *
 * @returns {import("react").ReactElement}
 */
export default function LocationScreen() {
  const router = useRouter();
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const loadDeviceLocation = useCallback(async () => {
    setIsLocating(true);
    setLocationError(null);

    try {
      const address = await fetchDeviceAddress();
      setDetectedLocation(address);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not detect your location.";
      setLocationError(message);
      showToast("error", "Location unavailable", message);
    } finally {
      setIsLocating(false);
    }
  }, []);

  useEffect(() => {
    loadDeviceLocation();
  }, [loadDeviceLocation]);

  const hasSelectedLocation = Boolean(country && state && city);
  const isComplete = hasSelectedLocation && pincode.length === 6;

  const handleContinue = async () => {
    if (!isComplete || isSaving) {
      showToast("error", "Incomplete", "Select your area and enter pincode to continue.");
      return;
    }

    try {
      setIsSaving(true);
      const data = await saveLocation({ city, state, country, pincode });
      showToast(
        "success",
        "Location saved",
        data?.message ?? "Your area has been saved successfully.",
      );
      router.replace("/(main)/(tabs)/home");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save your location.";
      showToast("error", "Error", message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/(auth)/(pages)/login");
  };

  return (
    <ScreenContainer className="pb-4 pt-4">
      <SafeAreaView className="min-h-0 flex-1">
          <View className="min-h-0 flex-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={handleGoBack}
              className="mb-4 h-10 w-10 items-center justify-center"
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </Pressable>

            <View className="mb-4 shrink-0 items-center">
              <WensForceLogo
                minSize={56}
                maxSize={80}
                widthRatio={0.24}
                heightRatio={0.07}
              />

              <Text className="mt-3 text-2xl font-bold text-foreground">
                Your location
              </Text>
              <Text className="mt-1 text-center text-sm text-muted">
                We detect your area and pincode when possible. Confirm or change any
                field below.
              </Text>
            </View>

            <KeyboardAwareScrollView
              className="min-h-0 flex-1"
              contentContainerClassName="gap-4 pb-2"
              showsVerticalScrollIndicator={false}
            >
              {isLocating ? (
                <View className="items-center rounded-2xl border border-white/10 bg-surface px-4 py-6">
                  <BubbleBufferLoader />
                  <Text className="mt-3 text-sm text-muted">
                    Detecting your location...
                  </Text>
                </View>
              ) : null}

              {locationError ? (
                <View className="gap-3 rounded-2xl border border-white/10 bg-surface px-4 py-4">
                  <Text className="text-sm text-muted">{locationError}</Text>
                  <Text className="text-sm text-muted">
                    You can still select your country, state, and city manually.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={loadDeviceLocation}
                    className="self-start rounded-full bg-primary px-4 py-2 active:opacity-80"
                  >
                    <Text className="text-sm font-semibold text-black">Try again</Text>
                  </Pressable>
                </View>
              ) : null}

              <ManualLocationFields
                country={country}
                state={state}
                city={city}
                pincode={pincode}
                onCountryChange={setCountry}
                onStateChange={setState}
                onCityChange={setCity}
                onPincodeChange={setPincode}
                detectedLocation={detectedLocation}
                isLocating={isLocating}
              />
            </KeyboardAwareScrollView>

            <View className="shrink-0 pt-4">
              <Button
                className="!rounded-2xl"
                disabled={!isComplete || isSaving}
                onPress={handleContinue}
              >
                {isSaving ? "Saving..." : "Continue"}
              </Button>
            </View>
          </View>
      </SafeAreaView>
    </ScreenContainer>
  );
}
