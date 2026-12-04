import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useDispatch } from "react-redux";
import { sendOtp, verifyOtp } from "../../api/auth.api";
import { setUser } from "../../app/store/slices/auth.slice";
import TermsAcceptance from "./TermsAcceptance";
import WensForceLogo from "../brand/WensForceLogo";
import PhoneInput from "../ui/PhoneInput";
import {
  formatResendCountdown,
  getAuthErrorMessage,
  getPhoneDigits,
  maskPhoneForDisplay,
  showAuthToast,
} from "../../lib/authOtpHelpers";
import { finishAuthNavigation } from "../../lib/authReturn";
import {
  beginLocationCapture,
  captureVerifiedLocation,
} from "../../lib/deviceLocation";
import { COUNTRY_DIAL_CODES } from "../../utils/Objects";

const DEFAULT_COUNTRY = "India";
const RESEND_SECONDS = 30;
const NAVY = "#0B2545";
const GOLD = "#C9A227";
const MUTED = "#94A3B8";

const cardShadowStyle =
  Platform.OS === "web"
    ? {
        boxShadow: "0 12px 40px rgba(15, 23, 42, 0.12)",
      }
    : {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
        elevation: 8,
      };

/**
 * @param {string} value
 * @returns {string[]}
 */
function splitOtpDigits(value) {
  const digits = value.replace(/\D/g, "").slice(0, 6);
  return Array.from({ length: 6 }, (_, index) => digits[index] ?? "");
}

/**
 * Desktop get-started card — phone entry then OTP verification (mockup layout).
 *
 * @returns {import("react").ReactElement}
 */
export default function DesktopPhoneOtpCard() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [needsTerms, setNeedsTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [resendSeconds, setResendSeconds] = useState(0);
  /** @type {import("react").MutableRefObject<(TextInput|null)[]>} */
  const otpRefs = useRef([]);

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

  const phoneDigits = getPhoneDigits(phone);
  const otpCells = splitOtpDigits(otp);

  useEffect(() => {
    if (!otpSent || resendSeconds <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setResendSeconds((current) => (current > 0 ? current - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [otpSent, resendSeconds]);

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
      setResendSeconds(RESEND_SECONDS);
      showAuthToast(
        "success",
        "OTP sent",
        data?.message ??
          `A verification code was sent to ${maskPhoneForDisplay(trimmedPhone, countryCode)}`,
      );
      requestAnimationFrame(() => otpRefs.current[0]?.focus());
    } catch (error) {
      const { title, message } = getAuthErrorMessage(error);
      showAuthToast("error", title, message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0) {
      return;
    }

    const trimmedPhone = getPhoneDigits(phone);
    if (!trimmedPhone) {
      return;
    }

    try {
      setIsLoading(true);
      const data = await sendOtp({ phone: trimmedPhone, countryCode });
      setOtp("");
      setResendSeconds(RESEND_SECONDS);
      showAuthToast(
        "success",
        "OTP resent",
        data?.message ?? "A new verification code has been sent.",
      );
      otpRefs.current[0]?.focus();
    } catch (error) {
      const { title, message } = getAuthErrorMessage(error);
      showAuthToast("error", title, message);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * @param {object} data
   * @param {Promise<import("../../lib/deviceLocation").DeviceAddress>} [locationPromise]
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

  /**
   * @param {string} text
   * @param {number} index
   */
  const handleOtpCellChange = (text, index) => {
    const digit = text.replace(/\D/g, "").slice(-1);
    const next = [...otpCells];
    next[index] = digit;
    const combined = next.join("").slice(0, 6);
    setOtp(combined);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  /**
   * @param {string} key
   * @param {number} index
   */
  const handleOtpKeyPress = (key, index) => {
    if (key === "Backspace" && !otpCells[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleChangeNumber = () => {
    setNeedsTerms(false);
    setOtpSent(false);
    setOtp("");
    setResendSeconds(0);
  };

  if (needsTerms) {
    return (
      <View
        className="w-full max-w-lg justify-center overflow-hidden rounded-3xl border border-neutral-100 bg-white px-6 py-10"
        style={cardShadowStyle}
      >
        <TermsAcceptance
          tone="light"
          busy={isLoading}
          onAccept={() => void handleVerifyOtp({ acceptedTerms: true })}
          onChangeNumber={handleChangeNumber}
        />
      </View>
    );
  }

  return (
    <View
      className="w-full max-w-lg overflow-hidden rounded-3xl border border-neutral-100 bg-white px-8 py-10"
      style={cardShadowStyle}
    >
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-primary/35" />
        <WensForceLogo size={112} minSize={112} maxSize={112} />
        <View className="h-px flex-1 bg-primary/35" />
      </View>

      <Text className="mt-8 text-center text-2xl font-bold" style={{ color: NAVY }}>
        Verify Your{" "}
        <Text style={{ color: GOLD }}>Phone Number</Text>
      </Text>

      <Text className="mt-3 text-center text-sm leading-5" style={{ color: MUTED }}>
        {otpSent
          ? "Enter the 6-digit OTP sent to your registered mobile number"
          : "Enter your mobile number to receive a 6-digit verification code"}
      </Text>

      {otpSent && phoneDigits ? (
        <View className="mt-6 flex-row flex-wrap items-center justify-center gap-2">
          <Text className="text-base font-bold" style={{ color: NAVY }}>
            {maskPhoneForDisplay(phoneDigits, countryCode)}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleChangeNumber}
            disabled={isLoading}
            className="flex-row items-center gap-1 active:opacity-80"
          >
            <Ionicons name="pencil" size={14} color={GOLD} />
            <Text className="text-sm font-semibold underline" style={{ color: GOLD }}>
              Change number
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-6">
        {otpSent ? (
          <View className="flex-row justify-between gap-2">
            {otpCells.map((digit, index) => (
              <TextInput
                key={`otp-${index}`}
                ref={(node) => {
                  otpRefs.current[index] = node;
                }}
                value={digit}
                onChangeText={(text) => handleOtpCellChange(text, index)}
                onKeyPress={({ nativeEvent }) =>
                  handleOtpKeyPress(nativeEvent.key, index)
                }
                keyboardType="number-pad"
                maxLength={1}
                editable={!isLoading}
                selectTextOnFocus
                className="h-12 flex-1 rounded-xl border border-neutral-200 bg-white text-center text-lg font-semibold text-foreground"
                style={otpCellStyles.input}
              />
            ))}
          </View>
        ) : (
          <PhoneInput
            value={phone}
            onChangeText={setPhone}
            country={country}
            countryCode={countryCode}
            countries={countryOptions}
            onCountryChange={setCountry}
            editable={!isLoading}
            placeholder="Phone number"
            tone="light"
          />
        )}
      </View>

      {otpSent ? (
        <View className="mt-4 items-center">
          {resendSeconds > 0 ? (
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="time-outline" size={14} color={MUTED} />
              <Text className="text-xs" style={{ color: MUTED }}>
                Resend OTP in {formatResendCountdown(resendSeconds)}
              </Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleResendOtp()}
              disabled={isLoading}
              className="active:opacity-80"
            >
              <Text className="text-xs font-semibold" style={{ color: GOLD }}>
                Resend OTP
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={isLoading}
        onPress={() => void (otpSent ? handleVerifyOtp() : handleSendOtp())}
        className={`mt-8 w-full flex-row items-center justify-center gap-2 rounded-full py-4 active:opacity-90 ${
          isLoading ? "opacity-60" : ""
        }`}
        style={{ backgroundColor: NAVY }}
      >
        <Text className="text-base font-bold" style={{ color: GOLD }}>
          {isLoading ? "Please wait..." : otpSent ? "Verify OTP" : "Send OTP"}
        </Text>
        {!isLoading ? (
          <Ionicons name="arrow-forward" size={18} color={GOLD} />
        ) : null}
      </Pressable>

      <View className="mt-8 border-t border-neutral-200 pt-5">
        <View className="flex-row items-center justify-center gap-2">
          <Ionicons name="lock-closed" size={14} color={GOLD} />
          <Text className="text-center text-xs" style={{ color: MUTED }}>
            Your information is protected and secure.
          </Text>
        </View>
      </View>
    </View>
  );
}

const otpCellStyles = StyleSheet.create({
  input: {
    maxWidth: 52,
    minWidth: 40,
  },
});
