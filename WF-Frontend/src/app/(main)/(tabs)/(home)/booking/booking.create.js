import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { isLoggedIn as selectIsLoggedIn } from "../../../../store/slices/auth.slice";
import { restoreAuthSession } from "../../../../../lib/restoreAuthSession";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  createBooking,
  getBookingCheckout,
} from "../../../../../api/booking.api";
import { getUnlockedProfile } from "../../../../../api/profile.api";
import {
  bodyguardPhotoKey,
  getUnblurredBodyguardPhotoUrl,
} from "../../../../../api/s3.api";
import LoginRequiredSheet from "../../../../../components/auth/LoginRequiredSheet";
import BookingClientNameFields from "../../../../../components/booking/BookingClientNameFields";
import { readGst } from "../../../../../lib/gst";
import BookingPaySummary, {
  advanceAmount,
} from "../../../../../components/booking/BookingPaySummary";
import CashfreeCheckoutModal from "../../../../../components/booking/CashfreeCheckoutModal";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import { HOME_SHELL_BACKGROUND } from "../../../../../components/layout/ScreenContainer";
import { getApiErrorMessage } from "../../../../../lib/apiError";
import { resolveBookingCategory } from "../../../../../lib/bookingCategory";
import { nestedHomeStickyFooterScrollPadding } from "../../../../../lib/homeFlowChrome";
import { KeyboardAwareScrollView } from "../../../../../lib/keyboardFieldScroll";
import { shouldOpenWebCashfreeCheckout } from "../../../../../lib/openCashfreeCheckout";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import { themeColors } from "../../../../../lib/theme";
import Toast from "../../../../../lib/toast";
import { useBookingAdvanceRate } from "../../../../../hooks/useBookingAdvanceRate";
import { useBookingClientName } from "../../../../../hooks/useBookingClientName";
import { usePlacesSearch } from "../../../../../hooks/usePlacesSearch";

const PAYMENT_RETURN_PATH = "/(main)/payments/return";
const DEFAULT_BASE_PRICE = 5000;
const PRIMARY = themeColors.primary;
/** Match nested home flows (profile, listing) — no gray #f2f2f2 stack/surface fill. */
const BOOKING_SCREEN_BG = HOME_SHELL_BACKGROUND;

/** @type {typeof import("@react-native-community/datetimepicker").default | null} */
const NativeDateTimePicker =
  Platform.OS === "web"
    ? null
    : require("@react-native-community/datetimepicker").default;

const LIGHT_BORDER = "rgba(0, 0, 0, 0.08)";

/**
 * @typedef {object} BookingPackageOption
 * @property {string} id
 * @property {string} hoursLabel
 * @property {string} shortLabel
 * @property {number} price
 * @property {string} description
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
function firstRouteParam(value) {
  if (Array.isArray(value)) return firstRouteParam(value[0]);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function decodeRouteParam(value) {
  let current = firstRouteParam(value);
  for (let i = 0; i < 3; i += 1) {
    if (!/%[0-9A-Fa-f]{2}/.test(current)) break;
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  return current.trim();
}

/**
 * @param {Record<string, unknown>} params
 * @returns {string|null}
 */
function photoKeyFromParams(params) {
  return (
    bodyguardPhotoKey(decodeRouteParam(params.photoKey)) ||
    bodyguardPhotoKey(decodeRouteParam(params.photoUrl))
  );
}

/**
 * @param {unknown} value
 * @returns {number|null}
 */
function parsePrice(value) {
  const raw = firstRouteParam(value);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

/**
 * @param {number} amount
 * @returns {string}
 */
function formatInr(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * @param {"event"|"permanent"} category
 * @param {number|null} basePrice
 * @returns {BookingPackageOption[]}
 */
function buildPackageOptions(category, basePrice) {
  const base = basePrice ?? DEFAULT_BASE_PRICE;

  if (category === "permanent") {
    return [
      {
        id: "monthly",
        hoursLabel: "MONTHLY",
        shortLabel: "Monthly",
        price: base,
        description:
          "Dedicated assignment with continuous coverage and monthly billing.",
      },
      {
        id: "trial",
        hoursLabel: "7 DAYS",
        shortLabel: "7-Day trial",
        price: Math.round(base * 0.35),
        description: "Short trial engagement before a long-term commitment.",
      },
    ];
  }

  /** Base price is for an 8-hour shift; scale linearly by duration. */
  const priceForHours = (hours) => Math.round((base / 8) * hours);

  return [
    {
      id: "8hr",
      hoursLabel: "8 HOURS",
      shortLabel: "8 Hr",
      price: priceForHours(8),
      description: "Standard operational shift. Includes perimeter checks.",
    },
    {
      id: "12hr",
      hoursLabel: "12 HOURS",
      shortLabel: "12 Hr",
      price: priceForHours(12),
      description: "Extended coverage for longer events and late nights.",
    },
    {
      id: "24hr",
      hoursLabel: "24 HOURS",
      shortLabel: "24 Hr",
      price: priceForHours(24),
      description: "Full-day protection for all-day events and overnight security.",
    },
  ];
}

/**
 * @param {"event"|"permanent"} category
 * @returns {string}
 */
function providerSubtitle(category) {
  return category === "permanent"
    ? "Dedicated Protection Specialist"
    : "Elite Event Specialist";
}

/**
 * @returns {Date}
 */
function defaultEventDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * @returns {Date}
 */
function defaultStartTime() {
  const date = new Date();
  date.setHours(18, 0, 0, 0);
  return date;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatEventDateLabel(date) {
  return date.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * @param {Date} date
 * @returns {string}
 */
/**
 * @param {Date} eventDate
 * @param {string} startTimeLabel
 * @param {string} packageId
 * @param {"event"|"permanent"} category
 * @returns {{ start: Date; end: Date; hours?: number }}
 */
function buildBookingWindow(eventDate, startTimeLabel, packageId, category, days = 1) {
  const start = new Date(eventDate);
  const match = startTimeLabel.match(/^(\d{2}):(\d{2})/);
  if (match) {
    start.setHours(Number(match[1]), Number(match[2]), 0, 0);
  }

  const end = new Date(start);
  const extraDays = Math.max(0, days - 1);

  if (category === "permanent") {
    end.setMonth(end.getMonth() + 1);
    end.setDate(end.getDate() + extraDays);
    return { start, end };
  }

  /** @type {Record<string, number>} */
  const hoursByPackage = {
    "8hr": 8,
    "12hr": 12,
    "24hr": 24,
  };
  const hours = hoursByPackage[packageId] ?? 8;
  end.setDate(end.getDate() + extraDays);
  end.setHours(end.getHours() + hours);
  return { start, end, hours };
}

function formatStartTimeLabel(date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const h24 = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const h12 = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${h24} (${h12})`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toWebDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toWebTimeInputValue(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * @param {string} value
 * @returns {Date | null}
 */
function parseWebDateInputValue(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const parsed = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  parsed.setHours(0, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * @param {string} value
 * @param {Date} baseDate
 * @returns {Date | null}
 */
function parseWebTimeInputValue(value, baseDate) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const parsed = new Date(baseDate);
  parsed.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** @typedef {"date"|"time"|null} ActivePicker */

/**
 * Google city autocomplete, same suggestion list as the car booking address field.
 *
 * @param {object} props
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {string} props.savedLocation
 * @param {string} props.iconColor
 * @param {string} props.placeholderColor
 * @param {string} props.borderColor
 * @returns {import("react").ReactElement}
 */
function CitySearchField({
  value,
  onChangeText,
  savedLocation,
  iconColor,
  placeholderColor,
  borderColor,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [pickedLabel, setPickedLabel] = useState(value);
  const blurTimer = useRef(null);
  const searchEnabled = isFocused && value.trim() !== pickedLabel.trim();
  const { places, isLoading } = usePlacesSearch(value, {
    enabled: searchEnabled,
    citiesOnly: true,
  });
  const showPlaces = searchEnabled && (isLoading || places.length > 0);

  /**
   * @param {{ label: string }} place
   */
  function choosePlace(place) {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setPickedLabel(place.label);
    onChangeText(place.label);
    setIsFocused(false);
  }

  function useSavedLocation() {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setPickedLabel(savedLocation);
    onChangeText(savedLocation);
    setIsFocused(false);
  }

  return (
    <View className="gap-1.5" style={{ zIndex: isFocused ? 20 : 1 }}>
      <Text className="text-[11px] font-semibold text-muted">City</Text>
      <View
        className="flex-row items-center gap-2 rounded-xl border px-3 py-3"
        style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
      >
        <Ionicons name="location-outline" size={18} color={iconColor} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setIsFocused(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setIsFocused(false), 200);
          }}
          placeholder="Search city"
          placeholderTextColor={placeholderColor}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          blurOnSubmit
          className="min-h-[22px] flex-1 text-sm text-foreground"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use saved location"
          onPress={useSavedLocation}
          className="active:opacity-80"
        >
          <Ionicons name="locate-outline" size={18} color={PRIMARY} />
        </Pressable>
      </View>
      {showPlaces ? (
        <View
          className="overflow-hidden rounded-xl border"
          style={{ borderColor, backgroundColor: themeColors.background }}
        >
          {isLoading && places.length === 0 ? (
            <Text className="px-3 py-3 text-sm text-muted">Searching cities…</Text>
          ) : null}
          {places.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              onPressIn={() => choosePlace(place)}
              onPress={() => choosePlace(place)}
              className="border-b px-3 py-3 active:opacity-90"
              style={{ borderBottomColor: borderColor }}
            >
              <Text className="text-sm font-semibold text-foreground">{place.mainText}</Text>
              {place.secondaryText ? (
                <Text className="mt-0.5 text-xs text-muted">{place.secondaryText}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * @param {object} props
 * @param {"date"|"time"} props.inputType
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {string} [props.minDate]
 * @param {string} props.label
 * @param {string} props.textColor
 * @returns {import("react").ReactElement|null}
 */
function WebDateTimeNativeInput({
  inputType,
  value,
  onChangeText,
  minDate,
  label,
  textColor,
}) {
  if (Platform.OS !== "web") {
    return null;
  }

  const inputStyle = {
    flex: 1,
    width: "100%",
    minHeight: 22,
    fontSize: 14,
    lineHeight: "22px",
    borderWidth: 0,
    outlineStyle: "none",
    backgroundColor: "transparent",
    color: textColor,
    padding: 0,
    margin: 0,
    fontFamily: "inherit",
  };

  return createElement("input", {
    type: inputType,
    value,
    min: inputType === "date" ? minDate : undefined,
    "aria-label": label,
    onChange: (event) => {
      const next = event.target.value;
      if (next) {
        onChangeText(next);
      }
    },
    style: inputStyle,
  });
}

/**
 * Desktop web — visible HTML date/time controls (wide layout).
 *
 * @param {object} props
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {"date"|"time"} props.inputType
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {string} [props.minDate]
 * @param {string} props.iconColor
 * @param {string} props.borderColor
 * @param {string} props.textColor
 * @returns {import("react").ReactElement}
 */
function WebDateTimeInputField({
  label,
  icon,
  inputType,
  value,
  onChangeText,
  minDate,
  iconColor,
  borderColor,
  textColor,
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <View
        className="flex-row items-center gap-2 rounded-xl border px-3 py-3"
        style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
      >
        <Ionicons name={icon} size={18} color={iconColor} />
        <View className="min-h-[22px] flex-1 justify-center">
          <WebDateTimeNativeInput
            inputType={inputType}
            value={value}
            onChangeText={onChangeText}
            minDate={minDate}
            label={label}
            textColor={textColor}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * Narrow mobile web — tap row to open the browser picker (no community picker on web).
 *
 * @param {object} props
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {"date"|"time"} props.inputType
 * @param {string} props.value
 * @param {string} props.displayValue
 * @param {(text: string) => void} props.onChangeText
 * @param {string} [props.minDate]
 * @param {string} props.iconColor
 * @param {string} props.borderColor
 * @param {string} props.textColor
 * @returns {import("react").ReactElement}
 */
function MobileWebDateTimeField({
  label,
  icon,
  inputType,
  value,
  displayValue,
  onChangeText,
  minDate,
  iconColor,
  borderColor,
  textColor,
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <View
        className="relative flex-row items-center gap-2 overflow-hidden rounded-xl border px-3 py-3"
        style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
      >
        <Ionicons name={icon} size={18} color={iconColor} />
        <Text className="flex-1 text-sm text-foreground">{displayValue}</Text>
        <Ionicons name="chevron-down" size={16} color={iconColor} />
        {Platform.OS === "web"
          ? createElement("input", {
              type: inputType,
              value,
              min: inputType === "date" ? minDate : undefined,
              "aria-label": label,
              onChange: (event) => {
                const next = event.target.value;
                if (next) {
                  onChangeText(next);
                }
              },
              style: {
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: "100%",
                height: "100%",
                opacity: 0,
                cursor: "pointer",
                color: textColor,
              },
            })
          : null}
      </View>
    </View>
  );
}

function DateTimePickerField({
  label,
  icon,
  displayValue,
  onPress,
  iconColor,
  borderColor,
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className="flex-row items-center gap-2 rounded-xl border px-3 py-3 active:opacity-90"
        style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
      >
        <Ionicons name={icon} size={18} color={iconColor} />
        <Text className="flex-1 text-sm text-foreground">{displayValue}</Text>
        <Ionicons name="chevron-down" size={16} color={iconColor} />
      </Pressable>
    </View>
  );
}

/**
 * @param {object} props
 * @param {BookingPackageOption} props.option
 * @param {boolean} props.selected
 * @param {() => void} props.onPress
 * @param {string} props.mutedColor
 * @param {string} props.borderColor
 * @param {boolean} [props.wideLayout=false]
 * @returns {import("react").ReactElement}
 */
function PackageCard({
  option,
  selected,
  onPress,
  mutedColor,
  borderColor,
  wideLayout = false,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`rounded-2xl border p-4 active:opacity-90 ${
        wideLayout ? "min-w-0 flex-1" : "mr-3 w-[248px]"
      } ${selected ? "border-primary" : ""}`}
      style={{
        backgroundColor: BOOKING_SCREEN_BG,
        ...(selected ? {} : { borderColor }),
      }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Ionicons
            name="time-outline"
            size={16}
            color={selected ? PRIMARY : mutedColor}
          />
          <Text
            className={`text-xs font-bold tracking-wide ${
              selected ? "text-primary" : "text-muted"
            }`}
          >
            {option.hoursLabel}
          </Text>
        </View>
        {selected ? (
          <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
            <Ionicons name="checkmark" size={14} color="#000000" />
          </View>
        ) : (
          <View
            className="h-6 w-6 rounded-full border"
            style={{ borderColor }}
          />
        )}
      </View>

      <Text className="mt-4 text-3xl font-bold text-foreground">
        {formatInr(option.price)}
      </Text>
      <Text className="mt-2 text-xs leading-5 text-muted">{option.description}</Text>
    </Pressable>
  );
}

/**
 * Native booking form — creates booking on server and opens Cashfree checkout.
 *
 * @returns {import("react").ReactElement}
 */
export default function BookingCreateScreen() {
  const router = useRouter();
  const loggedIn = useSelector(selectIsLoggedIn);
  const isWideLayout = useIsWideAppLayout();
  const scrollBottomPadding = nestedHomeStickyFooterScrollPadding(88);
  const colors = themeColors;
  const params = useLocalSearchParams();
  const borderColor = LIGHT_BORDER;

  const profileId = firstRouteParam(params.profileId);
  const profileName =
    decodeRouteParam(params.profileName) || "Service provider";
  const category = resolveBookingCategory(
    params.category ?? params.listingCategory,
  );
  const price = parsePrice(params.price);
  const locationLabel =
    decodeRouteParam(params.locationLabel) || "Location TBD";
  const paramPhotoKey = photoKeyFromParams(params);
  const experience = decodeRouteParam(params.experience) || null;
  const [photoUrl, setPhotoUrl] = useState(null);
  const [gst, setGst] = useState(null);

  useEffect(() => {
    if (!loggedIn) {
      setPhotoUrl(null);
      return undefined;
    }

    let cancelled = false;

    void (async () => {
      let key = paramPhotoKey;

      if (profileId) {
        try {
          const data = await getUnlockedProfile(profileId);
          key = bodyguardPhotoKey(data?.profile?.photo_url) || key;
          if (!cancelled) setGst(readGst(data?.profile));
        } catch {
          // Use the key passed from the profile screen.
        }
      }

      try {
        const url = await getUnblurredBodyguardPhotoUrl(key);
        if (!cancelled) setPhotoUrl(url);
      } catch {
        if (!cancelled) setPhotoUrl(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loggedIn, paramPhotoKey, profileId]);

  const packageOptions = useMemo(
    () => buildPackageOptions(category, price),
    [category, price],
  );

  const [packageId, setPackageId] = useState(() => packageOptions[0].id);

  useEffect(() => {
    setPackageId((current) =>
      packageOptions.some((option) => option.id === current)
        ? current
        : packageOptions[0].id,
    );
  }, [packageOptions]);
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [startTime, setStartTime] = useState(defaultStartTime);
  /** @type {[ActivePicker, import("react").Dispatch<import("react").SetStateAction<ActivePicker>>]} */
  const [activePicker, setActivePicker] = useState(null);
  const [venue, setVenue] = useState(locationLabel);
  const {
    firstName,
    lastName,
    setFirstName,
    setLastName,
    namePayload,
    rememberSavedName,
  } = useBookingClientName();
  const [personnelCount, setPersonnelCount] = useState(1);
  const [days, setDays] = useState(1);
  const { percentage, error: advanceRateError } = useBookingAdvanceRate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const payLockRef = useRef(false);
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);
  /** @type {[null | { paymentSessionId: string; orderId: string; environment: "sandbox"|"production" }, import("react").Dispatch<import("react").SetStateAction<null | { paymentSessionId: string; orderId: string; environment: "sandbox"|"production" }>>]} */
  const [webCheckout, setWebCheckout] = useState(null);

  const eventDateLabel = formatEventDateLabel(eventDate);
  const startTimeLabel = formatStartTimeLabel(startTime);
  const minimumEventDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }, []);

  /** Laptop / desktop web — inline HTML controls; phones & iPad use native picker. */
  const useDesktopWebDateTime = isWideLayout && Platform.OS === "web";
  const useNativeDateTime = Platform.OS !== "web";

  const handleWebDateInput = (text) => {
    const parsed = parseWebDateInputValue(text);
    if (parsed) {
      setEventDate(parsed);
    }
  };

  const handleWebTimeInput = (text) => {
    const parsed = parseWebTimeInputValue(text, eventDate);
    if (parsed) {
      setStartTime(parsed);
    }
  };

  /**
   * @param {"date"|"time"} mode
   */
  const togglePicker = (mode) => {
    setActivePicker((current) => (current === mode ? null : mode));
  };

  /**
   * @param {import("@react-native-community/datetimepicker").DateTimePickerEvent} event
   * @param {Date | undefined} selected
   */
  const handleDateChange = (event, selected) => {
    if (Platform.OS === "android") {
      setActivePicker(null);
    }

    if (event.type === "dismissed") {
      if (Platform.OS === "ios") {
        setActivePicker(null);
      }
      return;
    }

    if (selected) {
      setEventDate(selected);
    }
  };

  /**
   * @param {import("@react-native-community/datetimepicker").DateTimePickerEvent} event
   * @param {Date | undefined} selected
   */
  const handleTimeChange = (event, selected) => {
    if (Platform.OS === "android") {
      setActivePicker(null);
    }

    if (event.type === "dismissed") {
      if (Platform.OS === "ios") {
        setActivePicker(null);
      }
      return;
    }

    if (selected) {
      setStartTime(selected);
    }
  };

  const selectedPackage =
    packageOptions.find((option) => option.id === packageId) ?? packageOptions[0];

  const perDayAmount = selectedPackage.price * personnelCount;
  const bookingCharge = perDayAmount * days;
  const payNow = advanceAmount(bookingCharge, percentage);

  const deploymentsLabel = experience ? `${experience} experience` : "Vetted operator";

  const finalizePayment = async (cashfreeOrderId) => {
    router.replace({
      pathname: PAYMENT_RETURN_PATH,
      params: { order_id: cashfreeOrderId },
    });
  };

  const releasePayLock = () => {
    payLockRef.current = false;
    setIsSubmitting(false);
  };

  const handleConfirm = async () => {
    if (!profileId || payLockRef.current) return;

    payLockRef.current = true;
    setIsSubmitting(true);

    try {
      if (!loggedIn) {
        const restored = await restoreAuthSession();
        if (!restored) {
          setLoginSheetVisible(true);
          releasePayLock();
          return;
        }
      }

      const clientName = namePayload();
      if (!clientName) {
        Toast.show({
          type: "error",
          text1: "Enter your first and last name",
        });
        releasePayLock();
        return;
      }

      if (payNow == null) {
        Toast.show({
          type: "error",
          text1: "Advance rate unavailable",
          text2: advanceRateError || "The booking advance percentage is not configured.",
        });
        releasePayLock();
        return;
      }

      const { start, end, hours } = buildBookingWindow(
        eventDate,
        startTimeLabel,
        packageId,
        category,
        days,
      );

      const createResponse = await createBooking({
        entity_type: "bodyguard",
        entity_id: profileId,
        amount: perDayAmount,
        currency: "INR",
        hours,
        days,
        booking_start: start.toISOString(),
        booking_end: end.toISOString(),
        first_name: clientName.first_name,
        last_name: clientName.last_name,
      });
      rememberSavedName(clientName.first_name, clientName.last_name);

      const booking = createResponse.booking;
      if (!booking?.id) {
        throw new Error("Invalid booking response from server.");
      }

      const checkout = await getBookingCheckout(booking.id);
      const paymentSessionId = checkout.paymentSessionId;
      const cashfreeOrderId = checkout.cashfreeOrderId;
      const environment = checkout.environment ?? "sandbox";

      if (!paymentSessionId || !cashfreeOrderId) {
        throw new Error("Payment session was not created.");
      }

      const checkoutParams = {
        paymentSessionId,
        orderId: cashfreeOrderId,
        environment,
      };

      if (shouldOpenWebCashfreeCheckout()) {
        setWebCheckout(checkoutParams);
        return;
      }

      releasePayLock();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not complete booking",
        text2: getApiErrorMessage(error, "Please try again."),
      });
      releasePayLock();
    }
  };

  const handleWebCheckoutComplete = async (cashfreeOrderId) => {
    setWebCheckout(null);
    setIsSubmitting(true);
    try {
      await finalizePayment(cashfreeOrderId);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Payment verification failed",
        text2: getApiErrorMessage(error, "Please check bookings shortly."),
      });
    } finally {
      releasePayLock();
    }
  };

  if (!profileId) {
    return (
      <View
        className="flex-1 px-0"
        style={{ backgroundColor: BOOKING_SCREEN_BG }}
      >
        <View
          className="items-center rounded-2xl border px-6 py-12"
          style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
        >
          <Ionicons name="alert-circle-outline" size={36} color={colors.muted} />
          <Text className="mt-4 text-center text-base font-semibold text-foreground">
            Missing profile
          </Text>
          <Text className="mt-2 text-center text-sm text-muted">
            Open a profile and tap Book Now to start a booking.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            className="mt-4 active:opacity-80"
          >
            <Text className="text-sm font-semibold text-primary">Go back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View
      className="min-h-0 flex-1"
      style={{ backgroundColor: BOOKING_SCREEN_BG }}
    >
      <KeyboardAwareScrollView
        style={{ backgroundColor: BOOKING_SCREEN_BG }}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5"
        contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
      >
        <View className="gap-1">
          <View className="flex-row items-center justify-between gap-3">
            <Text className="text-2xl font-bold text-foreground">Book Bodyguard</Text>
            <View className="flex-row items-center gap-1.5 rounded-full border border-[#22C55E]/40 bg-[#22C55E]/10 px-2.5 py-1">
              <Ionicons name="shield-checkmark" size={12} color="#22C55E" />
              <Text className="text-[10px] font-bold uppercase tracking-wide text-[#22C55E]">
                Secure
              </Text>
            </View>
          </View>
          <Text className="text-xs font-medium text-red-500">
          <Text className="underline">Disclaimer:</Text> Same or equal profile will be provided as per availability.
          </Text>
        </View>

        <View
          className="flex-row items-center gap-3 rounded-2xl border p-3"
          style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
        >
          <View
            className="h-16 w-16 overflow-hidden rounded-xl"
            style={{ backgroundColor: BOOKING_SCREEN_BG }}
          >
            {photoUrl ? (
              <Image
                source={{ uri: photoUrl }}
                className="h-16 w-16"
                style={{ width: 64, height: 64 }}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ) : (
              <View className="h-full w-full items-center justify-center">
                <Ionicons name="person" size={28} color={colors.muted} />
              </View>
            )}
          </View>

          <View className="min-w-0 flex-1">
            <Text className="text-base font-bold text-foreground" numberOfLines={1}>
              {profileName}
            </Text>
            <Text className="mt-0.5 text-xs text-muted">{providerSubtitle(category)}</Text>
          </View>

          <View className="items-end">
            
            <Text className="mt-1 text-[10px] text-muted">{deploymentsLabel}</Text>
          </View>
        </View>

        <View className="gap-3">
          <Text className="text-base font-bold text-foreground">Select Package</Text>
          {category === "event" ? (
            <Text className="text-xs text-muted">
              Rates are based on the listed 8-hour price, scaled for 12 and 24 hours.
            </Text>
          ) : null}
          {isWideLayout ? (
            <View className="flex-row gap-3">
              {packageOptions.map((option) => (
                <PackageCard
                  key={option.id}
                  wideLayout
                  option={option}
                  selected={packageId === option.id}
                  onPress={() => setPackageId(option.id)}
                  mutedColor={colors.muted}
                  borderColor={borderColor}
                />
              ))}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="pr-2"
            >
              {packageOptions.map((option) => (
                <PackageCard
                  key={option.id}
                  option={option}
                  selected={packageId === option.id}
                  onPress={() => setPackageId(option.id)}
                  mutedColor={colors.muted}
                  borderColor={borderColor}
                />
              ))}
            </ScrollView>
          )}
        </View>

        <View className="gap-3">
          <Text className="text-base font-bold text-foreground">Deployment Details</Text>
          <BookingClientNameFields
            firstName={firstName}
            lastName={lastName}
            onChangeFirstName={setFirstName}
            onChangeLastName={setLastName}
          />
          {useDesktopWebDateTime ? (
            <>
              <WebDateTimeInputField
                label="Event Date"
                icon="calendar-outline"
                inputType="date"
                value={toWebDateInputValue(eventDate)}
                minDate={toWebDateInputValue(minimumEventDate)}
                onChangeText={handleWebDateInput}
                iconColor={colors.muted}
                borderColor={borderColor}
                textColor={colors.foreground}
              />
              <WebDateTimeInputField
                label="Start Time"
                icon="time-outline"
                inputType="time"
                value={toWebTimeInputValue(startTime)}
                onChangeText={handleWebTimeInput}
                iconColor={colors.muted}
                borderColor={borderColor}
                textColor={colors.foreground}
              />
            </>
          ) : null}

          {useNativeDateTime ? (
            <>
              <DateTimePickerField
                label="Event Date"
                icon="calendar-outline"
                displayValue={eventDateLabel}
                onPress={() => togglePicker("date")}
                iconColor={colors.muted}
                borderColor={borderColor}
              />
              {activePicker === "date" && NativeDateTimePicker ? (
                <View className="gap-2">
                  <NativeDateTimePicker
                    value={eventDate}
                    mode="date"
                    minimumDate={minimumEventDate}
                    display={Platform.OS === "ios" ? "inline" : "default"}
                    themeVariant="light"
                    onChange={handleDateChange}
                  />
                  {Platform.OS === "ios" ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setActivePicker(null)}
                      className="self-end active:opacity-80"
                    >
                      <Text className="text-sm font-semibold text-primary">Done</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <DateTimePickerField
                label="Start Time"
                icon="time-outline"
                displayValue={startTimeLabel}
                onPress={() => togglePicker("time")}
                iconColor={colors.muted}
                borderColor={borderColor}
              />
              {activePicker === "time" && NativeDateTimePicker ? (
                <View className="gap-2">
                  <NativeDateTimePicker
                    value={startTime}
                    mode="time"
                    is24Hour={false}
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    themeVariant="light"
                    onChange={handleTimeChange}
                  />
                  {Platform.OS === "ios" ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setActivePicker(null)}
                      className="self-end active:opacity-80"
                    >
                      <Text className="text-sm font-semibold text-primary">Done</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          {Platform.OS === "web" && !isWideLayout ? (
            <>
              <MobileWebDateTimeField
                label="Event Date"
                icon="calendar-outline"
                inputType="date"
                value={toWebDateInputValue(eventDate)}
                displayValue={eventDateLabel}
                minDate={toWebDateInputValue(minimumEventDate)}
                onChangeText={handleWebDateInput}
                iconColor={colors.muted}
                borderColor={borderColor}
                textColor={colors.foreground}
              />
              <MobileWebDateTimeField
                label="Start Time"
                icon="time-outline"
                inputType="time"
                value={toWebTimeInputValue(startTime)}
                displayValue={startTimeLabel}
                onChangeText={handleWebTimeInput}
                iconColor={colors.muted}
                borderColor={borderColor}
                textColor={colors.foreground}
              />
            </>
          ) : null}
          <CitySearchField
            value={venue}
            onChangeText={setVenue}
            savedLocation={locationLabel}
            iconColor={colors.muted}
            placeholderColor={colors.muted}
            borderColor={borderColor}
          />
          <View
            className="flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-4"
            style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
          >
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">
                Number of days <Text className="text-red-500">*</Text>
              </Text>
              <Text className="mt-1 text-xs text-muted">
                The selected package is charged once for each day
              </Text>
            </View>
            <View className="flex-row items-center gap-3">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease days"
                disabled={days <= 1}
                onPress={() => setDays((count) => Math.max(1, count - 1))}
                className={`h-9 w-9 items-center justify-center rounded-lg border active:opacity-80 ${
                  days <= 1 ? "opacity-40" : ""
                }`}
                style={{ borderColor }}
              >
                <Ionicons name="remove" size={18} color={PRIMARY} />
              </Pressable>
              <Text className="min-w-[20px] text-center text-lg font-bold text-foreground">
                {days}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase days"
                disabled={days >= 90}
                onPress={() => setDays((count) => Math.min(90, count + 1))}
                className={`h-9 w-9 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 active:opacity-80 ${
                  days >= 90 ? "opacity-40" : ""
                }`}
              >
                <Ionicons name="add" size={18} color={PRIMARY} />
              </Pressable>
            </View>
          </View>
        </View>

        <View
          className="flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-4"
          style={{ borderColor, backgroundColor: BOOKING_SCREEN_BG }}
        >
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground">No. of Personnel</Text>
            <Text className="mt-1 text-xs text-muted">
              Deploy multiple units for wider coverage
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrease personnel"
              disabled={personnelCount <= 1}
              onPress={() => setPersonnelCount((count) => Math.max(1, count - 1))}
              className={`h-9 w-9 items-center justify-center rounded-lg border active:opacity-80 ${
                personnelCount <= 1 ? "opacity-40" : ""
              }`}
              style={{ borderColor }}
            >
              <Ionicons name="remove" size={18} color={PRIMARY} />
            </Pressable>
            <Text className="min-w-[20px] text-center text-lg font-bold text-foreground">
              {personnelCount}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Increase personnel"
              disabled={personnelCount >= 5}
              onPress={() => setPersonnelCount((count) => Math.min(5, count + 1))}
              className={`h-9 w-9 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 active:opacity-80 ${
                personnelCount >= 5 ? "opacity-40" : ""
              }`}
            >
              <Ionicons name="add" size={18} color={PRIMARY} />
            </Pressable>
          </View>
        </View>
      </KeyboardAwareScrollView>

      <BookingPaySummary
        rows={[
          {
            label: "Package / day",
            value: `${formatInr(selectedPackage.price)} × ${personnelCount} ${
              personnelCount === 1 ? "guard" : "guards"
            }`,
          },
          { label: "Days", value: String(days) },
        ]}
        gross={bookingCharge}
        percentage={percentage}
        gst={gst}
        rateError={advanceRateError}
        borderColor={borderColor}
        backgroundColor={BOOKING_SCREEN_BG}
        actions={
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting || webCheckout != null || payNow == null}
            onPress={() => void handleConfirm()}
            className={`min-w-[148px] flex-row items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-90 ${
              isSubmitting || webCheckout != null || payNow == null ? "opacity-70" : ""
            }`}
          >
            {isSubmitting ? (
              <BubbleBufferLoader />
            ) : (
              <Text className="text-sm font-bold text-black">Proceed to Pay</Text>
            )}
          </Pressable>
        }
      />

      {webCheckout ? (
        <CashfreeCheckoutModal
          visible
          paymentSessionId={webCheckout.paymentSessionId}
          orderId={webCheckout.orderId}
          environment={webCheckout.environment}
          onClose={() => {
            releasePayLock();
            setWebCheckout(null);
          }}
          onComplete={(orderId) => void handleWebCheckoutComplete(orderId)}
        />
      ) : null}

      <LoginRequiredSheet
        visible={loginSheetVisible}
        onClose={() => setLoginSheetVisible(false)}
        title="Sign in to complete booking"
        message="Bookings are tied to your client account. Sign in to continue to secure checkout."
      />
    </View>
  );
}
