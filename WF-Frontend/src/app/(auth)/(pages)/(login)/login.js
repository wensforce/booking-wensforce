import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { sendOtp, verifyOtp } from "../../../../api/auth.api";
import {
  getAuthErrorMessage,
  getPhoneDigits,
  showAuthToast,
} from "../../../../lib/authOtpHelpers";
import TermsAcceptance from "../../../../components/auth/TermsAcceptance";
import WensForceLogo from "../../../../components/brand/WensForceLogo";
import ScreenContainer from "../../../../components/layout/ScreenContainer";
import { KeyboardAwareScrollView } from "../../../../lib/keyboardFieldScroll";
import Button from "../../../../components/ui/button";
import Input from "../../../../components/ui/input";
import PhoneInput from "../../../../components/ui/PhoneInput";
import { COUNTRY_DIAL_CODES } from "../../../../utils/Objects";
import { useDispatch } from "react-redux";
import { setUser } from "../../../../app/store/slices/auth.slice.js";
import { finishAuthNavigation } from "../../../../lib/authReturn";
import {
  beginLocationCapture,
  captureVerifiedLocation,
} from "../../../../lib/deviceLocation";

const DEFAULT_COUNTRY = "India";

/**
 * Native login screen with OTP verification.
 *
 * @returns {import("react").ReactElement}
 */
export default function LoginScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [needsTerms, setNeedsTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);

  const countryOptions = useMemo(
    () =>
      Object.entries(COUNTRY_DIAL_CODES).map(([name, code]) => ({
        label: `${name} (${code})`,
        value: name,
      })),
    [],
  );

  const countryCode =
    COUNTRY_DIAL_CODES[country] ?? COUNTRY_DIAL_CODES[DEFAULT_COUNTRY];

  const handleSendOtp = async () => {
    const trimmedPhone = getPhoneDigits(phone);

    if (!trimmedPhone) {
      showAuthToast(
        "error",
        "Invalid phone number",
        "Enter a valid phone number.",
      );
      return;
    }

    try {
      setIsLoading(true);
      const data = await sendOtp({ phone: trimmedPhone, countryCode });
      setOtpSent(true);
      setOtp("");
      showAuthToast(
        "success",
        "OTP sent",
        data?.message ?? `A verification code was sent to ${countryCode} •••••${trimmedPhone.slice(-4)}`,
      );
    } catch (error) {
      const { title, message } = getAuthErrorMessage(error);
      showAuthToast("error", title, message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    const trimmedPhone = getPhoneDigits(phone);

    if (!trimmedPhone) {
      showAuthToast("error", "Invalid phone number", "Enter a valid phone number.");
      return;
    }

    try {
      setIsLoading(true);
      const data = await sendOtp({ phone: trimmedPhone, countryCode });
      setOtp("");
      showAuthToast("success", "OTP resent", data?.message ?? "A new verification code has been sent.");
    } catch (error) {
      const { title, message } = getAuthErrorMessage(error);
      showAuthToast("error", title, message);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * @param {object} data
   * @param {Promise<import("../../../../lib/deviceLocation").DeviceAddress>} [locationPromise]
   */
  const finishLogin = async (data, locationPromise) => {
    const location = await captureVerifiedLocation(locationPromise);
    showAuthToast(
      "success",
      "Verified",
      location.permissionDenied
        ? "Allow location access so we can set your city."
        : (data?.message ?? "Phone number verified successfully."),
    );
    dispatch(setUser(data?.user ?? { authenticated: true }));
    finishAuthNavigation(router);
  };

  const handleVerifyOtp = async ({ acceptedTerms = false } = {}) => {
    const trimmedPhone = getPhoneDigits(phone);

    if (!trimmedPhone) {
      showAuthToast("error", "Invalid phone number", "Enter a valid phone number.");
      return;
    }

    if (otp.length !== 6) {
      showAuthToast("error", "Invalid OTP", "Please enter the 6-digit verification code.");
      return;
    }

    const locationPromise = beginLocationCapture();

    try {
      setIsLoading(true);
      const data = await verifyOtp({
        phone: trimmedPhone,
        otp,
        countryCode,
        acceptedTerms,
      });

      if (data?.requires_terms_acceptance) {
        setNeedsTerms(true);
        return;
      }

      await finishLogin(data, locationPromise);
    } catch (error) {
      const { title, message } = getAuthErrorMessage(error);
      showAuthToast("error", title, message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeNumber = () => {
    setNeedsTerms(false);
    setOtpSent(false);
    setOtp("");
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/(auth)/getStarted");
  };

  return (
    <ScreenContainer className="pb-8 pt-4">
      <SafeAreaView className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleGoBack}
            className="mb-2 h-10 w-10 items-center justify-center"
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </Pressable>

          {needsTerms ? (
            <View className="flex-1 justify-center">
              <TermsAcceptance
                tone="dark"
                busy={isLoading}
                onAccept={() => void handleVerifyOtp({ acceptedTerms: true })}
                onChangeNumber={handleChangeNumber}
              />
            </View>
          ) : (
          <KeyboardAwareScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerClassName="flex-grow"
          >
            <View className="mb-8 items-center">
              <WensForceLogo
                minSize={64}
                maxSize={104}
                widthRatio={0.28}
                heightRatio={0.08}
              />

              <Text className="mt-4 text-3xl font-bold text-foreground">Welcome</Text>
              <Text className="mt-2 text-base text-muted">Sign in to continue</Text>
            </View>
            <View className="gap-4">
                  <PhoneInput
                    value={phone}
                    onChangeText={setPhone}
                    country={country}
                    countryCode={countryCode}
                    countries={countryOptions}
                    onCountryChange={setCountry}
                    editable={!otpSent && !isLoading}
                  />

                  {otpSent && (
                    <View className="gap-2">
                      <Input
                        value={otp}
                        onChangeText={(text) => setOtp(text.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        keyboardType="number-pad"
                        maxLength={6}
                        editable={!isLoading}
                      />

                      <Pressable
                        accessibilityRole="button"
                        onPress={handleResendOtp}
                        disabled={isLoading}
                        className="self-end"
                      >
                        <Text className="text-xs font-medium text-primary">Resend OTP</Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                <View className="mt-8 gap-4">
                  <Button
                    className="!rounded-2xl"
                    disabled={isLoading}
                    onPress={otpSent ? () => void handleVerifyOtp() : handleSendOtp}
                  >
                    {isLoading ? "Please wait..." : otpSent ? "Verify OTP" : "Send OTP"}
                  </Button>
                </View>
          </KeyboardAwareScrollView>
          )}
      </SafeAreaView>
    </ScreenContainer>
  );
}
