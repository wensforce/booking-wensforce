import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { createBooking, getBookingCheckout } from "../../../../../api/booking.api";
import { getCar } from "../../../../../api/car.api";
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
import { nestedHomeStickyFooterScrollPadding } from "../../../../../lib/homeFlowChrome";
import { KeyboardAwareScrollView } from "../../../../../lib/keyboardFieldScroll";
import { shouldOpenWebCashfreeCheckout } from "../../../../../lib/openCashfreeCheckout";
import { restoreAuthSession } from "../../../../../lib/restoreAuthSession";
import { themeColors } from "../../../../../lib/theme";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import Toast from "../../../../../lib/toast";
import { useCategories } from "../../../../../hooks/useCategories";
import { useBookingAdvanceRate } from "../../../../../hooks/useBookingAdvanceRate";
import { useBookingClientName } from "../../../../../hooks/useBookingClientName";
import { usePlacesSearch } from "../../../../../hooks/usePlacesSearch";
import { isLoggedIn as selectIsLoggedIn } from "../../../../store/slices/auth.slice";
import { selectChildren } from "../../../../store/slices/catalog.slice";
import { addToWishlist } from "../../../../store/slices/wishlist.slice";

const PAYMENT_RETURN_PATH = "/(main)/payments/return";
const WISHLIST_PATH = "/(main)/(tabs)/wishlist";
const PACKAGE_KEY = /^(\d+)hr_(\d+)km$/;
const LIGHT_BORDER = "rgba(0, 0, 0, 0.08)";
const PRIMARY = themeColors.primary;

/** @type {typeof import("@react-native-community/datetimepicker").default | null} */
const NativeDateTimePicker =
  Platform.OS === "web"
    ? null
    : require("@react-native-community/datetimepicker").default;

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * @param {unknown} pricing
 * @returns {{ id: string, hours: number, km: number, price: number, hoursLabel: string, shortLabel: string, description: string }[]}
 */
function packagesFromPricing(pricing) {
  if (!pricing || typeof pricing !== "object" || Array.isArray(pricing)) return [];
  return Object.entries(pricing)
    .flatMap(([key, value]) => {
      const match = PACKAGE_KEY.exec(key);
      const price = Number(value);
      if (!match || !Number.isInteger(price) || price <= 0) return [];
      const hours = Number(match[1]);
      const km = Number(match[2]);
      return [
        {
          id: key,
          hours,
          km,
          price,
          hoursLabel: `${hours} HOURS`,
          shortLabel: `${hours} Hr`,
          description: `${hours} hours · ${km} km included`,
        },
      ];
    })
    .sort((a, b) => a.hours - b.hours || a.km - b.km);
}

/**
 * @param {number} amount
 * @returns {string}
 */
function formatInr(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toDateInput(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toTimeInput(date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatDateLabel(date) {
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
function formatTimeLabel(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * @param {string} value
 * @returns {Date | null}
 */
function parseDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  parsed.setHours(0, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * @param {string} value
 * @param {Date} base
 * @returns {Date | null}
 */
function parseTimeInput(value, base) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const parsed = new Date(base);
  parsed.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Combine the chosen day and time, then end the trip after the package hours.
 *
 * @param {Date} day
 * @param {Date} time
 * @param {number} hours
 */
function bookingWindow(day, time, hours, days = 1) {
  const start = new Date(day);
  start.setHours(time.getHours(), time.getMinutes(), 0, 0);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + Math.max(0, days - 1));
  end.setTime(end.getTime() + hours * 60 * 60 * 1000);
  return { start, end };
}

/**
 * Car booking laid out like the bodyguard booking screen.
 * Pickup, drop, and the selected package are stored on the booking.
 *
 * @returns {import("react").ReactElement}
 */
export default function CarBookingScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const loggedIn = useSelector(selectIsLoggedIn);
  const isWideLayout = useIsWideAppLayout();
  const params = useLocalSearchParams();
  const carId = readParam(params.carId);
  const category = readParam(params.category);
  const subCategory = readParam(params.sub_category);
  const productId = readParam(params.productId);
  const { categories } = useCategories(productId, "car-booking");
  const categoryRow = categories.find(
    (row) => row.is_active !== false && row.slug === category,
  );
  const subCategories = useSelector((state) => selectChildren(state, categoryRow?.id ?? null));
  const scrollBottomPadding = nestedHomeStickyFooterScrollPadding(88);
  const dropInputRef = useRef(null);

  const [car, setCar] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(carId));
  const [loadError, setLoadError] = useState(null);
  const [packageId, setPackageId] = useState("");
  const [pickup, setPickup] = useState("");
  const [drop, setDrop] = useState("");
  const [days, setDays] = useState(1);
  const { percentage, error: advanceRateError } = useBookingAdvanceRate();
  const {
    firstName,
    lastName,
    setFirstName,
    setLastName,
    namePayload,
    rememberSavedName,
  } = useBookingClientName();
  const [tripDate, setTripDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(0, 0, 0, 0);
    return date;
  });
  const [tripTime, setTripTime] = useState(() => {
    const date = new Date();
    date.setHours(10, 0, 0, 0);
    return date;
  });
  /** @type {["date"|"time"|null, import("react").Dispatch<import("react").SetStateAction<"date"|"time"|null>>]} */
  const [activePicker, setActivePicker] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const payLockRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);
  const [webCheckout, setWebCheckout] = useState(null);

  const load = useCallback(async () => {
    if (!carId || !category || !subCategory) {
      setLoadError("Missing car.");
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const next = await getCar(category, subCategory, carId);
      setCar(next);
      if (!next) setLoadError("Car not found.");
    } catch (error) {
      setCar(null);
      setLoadError(getApiErrorMessage(error, "Could not load this car."));
    } finally {
      setIsLoading(false);
    }
  }, [carId, category, subCategory]);

  useEffect(() => {
    void load();
  }, [load]);

  const packages = useMemo(() => packagesFromPricing(car?.pricing), [car]);

  useEffect(() => {
    if (!packages.length) return;
    setPackageId((current) =>
      packages.some((item) => item.id === current) ? current : packages[0].id,
    );
  }, [packages]);

  const selected = packages.find((item) => item.id === packageId) ?? packages[0];
  const minimumDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }, []);

  /**
   * @param {import("@react-native-community/datetimepicker").DateTimePickerEvent} event
   * @param {Date | undefined} value
   */
  const handleNativeDate = (event, value) => {
    if (Platform.OS === "android") setActivePicker(null);
    if (event.type === "dismissed") return;
    if (value) {
      const next = new Date(value);
      next.setHours(0, 0, 0, 0);
      setTripDate(next);
    }
  };

  /**
   * @param {import("@react-native-community/datetimepicker").DateTimePickerEvent} event
   * @param {Date | undefined} value
   */
  const handleNativeTime = (event, value) => {
    if (Platform.OS === "android") setActivePicker(null);
    if (event.type === "dismissed") return;
    if (value) setTripTime(value);
  };

  const tripDetails = () => {
    if (!car || !selected) return null;
    if (pickup.trim().length < 3 || drop.trim().length < 3) {
      Toast.show({
        type: "error",
        text1: "Add pickup and drop",
        text2: "Both addresses are required.",
      });
      return null;
    }
    const window = bookingWindow(tripDate, tripTime, selected.hours, days);
    if (!window || window.start.getTime() <= Date.now()) {
      Toast.show({
        type: "error",
        text1: "Choose a future pickup time",
      });
      return null;
    }
    return window;
  };

  const handleSave = async () => {
    if (!car || !selected || isSaving || isSubmitting) return;
    const window = tripDetails();
    if (!window) return;

    if (!loggedIn) {
      const restored = await restoreAuthSession();
      if (!restored) {
        setLoginSheetVisible(true);
        return;
      }
    }

    const subRow = subCategories.find(
      (row) => row.is_active !== false && row.slug === subCategory,
    );

    setIsSaving(true);
    try {
      await dispatch(
        addToWishlist({
          product_id: car.id,
          ...(categoryRow ? { category_id: categoryRow.id } : {}),
          ...(subRow ? { sub_category_id: subRow.id } : {}),
          hours: selected.hours,
          km: selected.km,
          pickup_address: pickup.trim(),
          drop_address: drop.trim(),
          booking_start: window.start.toISOString(),
          booking_end: window.end.toISOString(),
        }),
      ).unwrap();
      Toast.show({ type: "success", text1: "Added to wishlist" });
      router.push(WISHLIST_PATH);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not add to wishlist",
        text2: typeof error === "string" ? error : getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const releasePayLock = () => {
    payLockRef.current = false;
    setIsSubmitting(false);
  };

  const handleConfirm = async () => {
    if (!car || !selected || payLockRef.current || isSaving) return;
    const window = tripDetails();
    if (!window) return;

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

      if (advanceAmount(selected.price * days, percentage) == null) {
        Toast.show({
          type: "error",
          text1: "Advance rate unavailable",
          text2: advanceRateError || "The booking advance percentage is not configured.",
        });
        releasePayLock();
        return;
      }

      const createResponse = await createBooking({
        entity_type: "car",
        entity_id: car.id,
        amount: selected.price,
        currency: "INR",
        package_key: selected.id,
        hours: selected.hours,
        pickup_address: pickup.trim(),
        drop_address: drop.trim(),
        days,
        booking_start: window.start.toISOString(),
        booking_end: window.end.toISOString(),
        first_name: clientName.first_name,
        last_name: clientName.last_name,
      });
      rememberSavedName(clientName.first_name, clientName.last_name);
      const booking = createResponse.booking;
      if (!booking?.id) throw new Error("Invalid booking response from server.");

      const checkout = await getBookingCheckout(booking.id);
      if (!checkout.paymentSessionId || !checkout.cashfreeOrderId) {
        throw new Error("Payment session was not created.");
      }
      if (shouldOpenWebCashfreeCheckout()) {
        setWebCheckout({
          paymentSessionId: checkout.paymentSessionId,
          orderId: checkout.cashfreeOrderId,
          environment: checkout.environment ?? "sandbox",
        });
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

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: HOME_SHELL_BACKGROUND }}>
        <BubbleBufferLoader />
      </View>
    );
  }

  if (!car || !selected) {
    return (
      <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: HOME_SHELL_BACKGROUND }}>
        <Ionicons name="alert-circle-outline" size={36} color={themeColors.muted} />
        <Text className="mt-4 text-center text-base font-semibold text-foreground">
          {loadError || "This car has no bookable package."}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} className="mt-4">
          <Text className="text-sm font-semibold text-primary">Go back</Text>
        </Pressable>
      </View>
    );
  }

  const paySummary = (
    <BookingPaySummary
      rows={[
        { label: "Package / day", value: formatInr(selected.price) },
        { label: "Days", value: String(days) },
      ]}
      gross={selected.price * days}
      percentage={percentage}
      gst={readGst(car)}
      rateError={advanceRateError}
      borderColor={LIGHT_BORDER}
      backgroundColor={HOME_SHELL_BACKGROUND}
      actions={
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save to wishlist"
            disabled={isSaving || isSubmitting}
            onPress={() => void handleSave()}
            className={`items-center justify-center rounded-xl border border-primary px-4 py-3 ${isSaving ? "opacity-70" : ""}`}
          >
            <Text className="text-sm font-bold text-primary">{isSaving ? "Saving…" : "Save"}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={
              isSubmitting ||
              isSaving ||
              webCheckout != null ||
              advanceAmount(selected.price * days, percentage) == null
            }
            onPress={() => void handleConfirm()}
            className={`min-w-[148px] items-center justify-center rounded-xl bg-primary px-4 py-3 ${
              isSubmitting ||
              isSaving ||
              webCheckout != null ||
              advanceAmount(selected.price * days, percentage) == null
                ? "opacity-70"
                : ""
            }`}
          >
            {isSubmitting ? (
              <BubbleBufferLoader />
            ) : (
              <Text className="text-sm font-bold text-black">Proceed to Pay</Text>
            )}
          </Pressable>
        </>
      }
    />
  );

  const overlays = (
    <>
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
          onComplete={(orderId) => {
            releasePayLock();
            setWebCheckout(null);
            router.replace({ pathname: PAYMENT_RETURN_PATH, params: { order_id: orderId } });
          }}
        />
      ) : null}
      <LoginRequiredSheet
        visible={loginSheetVisible}
        onClose={() => setLoginSheetVisible(false)}
        title="Sign in to complete booking"
        message="Bookings are tied to your client account. Sign in to continue to secure checkout."
      />
    </>
  );

  if (isWideLayout) {
    return (
      <View className="min-h-0 flex-1" style={{ backgroundColor: HOME_SHELL_BACKGROUND }}>
        <View className="min-h-0 flex-1 flex-row gap-6">
          <KeyboardAwareScrollView
            className="min-h-0 min-w-0 flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerClassName="gap-5"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            <CarBookingWideLeft
              car={car}
              packages={packages}
              selectedId={selected.id}
              onSelectPackage={setPackageId}
            />
          </KeyboardAwareScrollView>
          <View
            className="min-h-0 min-w-0 flex-1 border-l pl-6"
            style={{ borderLeftColor: LIGHT_BORDER, position: "relative" }}
          >
            <KeyboardAwareScrollView
              className="min-h-0 flex-1"
              showsVerticalScrollIndicator={false}
              contentContainerClassName="gap-5"
              contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
            >
              <CarBookingWideRight
                firstName={firstName}
                lastName={lastName}
                onChangeFirstName={setFirstName}
                onChangeLastName={setLastName}
                pickup={pickup}
                drop={drop}
                onChangePickup={setPickup}
                onChangeDrop={setDrop}
                dropInputRef={dropInputRef}
                tripDate={tripDate}
                tripTime={tripTime}
                minimumDate={minimumDate}
                onChangeTripDate={setTripDate}
                onChangeTripTime={setTripTime}
                days={days}
                onChangeDays={setDays}
                activePicker={activePicker}
                onTogglePicker={setActivePicker}
                onNativeDate={handleNativeDate}
                onNativeTime={handleNativeTime}
              />
            </KeyboardAwareScrollView>
            {paySummary}
          </View>
        </View>
        {overlays}
      </View>
    );
  }

  return (
    <View className="min-h-0 flex-1" style={{ backgroundColor: HOME_SHELL_BACKGROUND }}>
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5"
        contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
      >
        <View className="gap-1">
          <Text className="text-2xl font-bold text-foreground">Book Car</Text>
          <Text className="text-xs text-muted">
            Chauffeur hire. The package price, hours, and kilometres are saved with this booking.
          </Text>
        </View>

        <View
          className="flex-row items-center gap-3 rounded-2xl border p-3"
          style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
        >
          <View className="h-16 w-16 overflow-hidden rounded-xl bg-black">
            {car.photo_url ? (
              <Image source={{ uri: car.photo_url }} style={{ width: 64, height: 64 }} resizeMode="cover" />
            ) : (
              <View className="h-full w-full items-center justify-center">
                <Ionicons name="car-sport-outline" size={28} color={themeColors.muted} />
              </View>
            )}
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-base font-bold text-foreground" numberOfLines={1}>
              {car.car_name || "Car"}
            </Text>
            <Text className="mt-0.5 text-xs text-muted" numberOfLines={1}>
              {[car.brand_name, car.car_model].filter(Boolean).join(" · ") || "Chauffeur-driven car"}
            </Text>
          </View>
        </View>

        <View className="gap-3">
          <Text className="text-base font-bold text-foreground">Select Package</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {packages.map((option) => {
              const isSelected = option.id === selected.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  onPress={() => setPackageId(option.id)}
                  className={`mr-3 w-[220px] rounded-2xl border p-4 ${isSelected ? "border-primary" : ""}`}
                  style={isSelected ? { backgroundColor: HOME_SHELL_BACKGROUND } : { borderColor: LIGHT_BORDER }}
                >
                  <Text className={`text-xs font-bold tracking-wide ${isSelected ? "text-primary" : "text-muted"}`}>
                    {option.hoursLabel}
                  </Text>
                  <Text className="mt-3 text-2xl font-bold text-foreground">{formatInr(option.price)}</Text>
                  <Text className="mt-2 text-xs text-muted">{option.description}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View className="gap-3">
          <Text className="text-base font-bold text-foreground">Trip Details</Text>
          <BookingClientNameFields
            firstName={firstName}
            lastName={lastName}
            onChangeFirstName={setFirstName}
            onChangeLastName={setLastName}
          />
          <AddressField
            label="Pickup location"
            icon="location-outline"
            value={pickup}
            placeholder="Where should the car arrive?"
            onChangeText={setPickup}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => dropInputRef.current?.focus()}
          />
          <AddressField
            inputRef={dropInputRef}
            label="Drop location"
            icon="flag-outline"
            value={drop}
            placeholder="Where should the trip end?"
            onChangeText={setDrop}
            returnKeyType="done"
          />
          {Platform.OS === "web" && isWideLayout ? (
            <>
              <WebPickerField
                label="Pickup date"
                icon="calendar-outline"
                inputType="date"
                value={toDateInput(tripDate)}
                minDate={toDateInput(minimumDate)}
                onChangeText={(text) => {
                  const parsed = parseDateInput(text);
                  if (parsed) setTripDate(parsed);
                }}
              />
              <WebPickerField
                label="Pickup time"
                icon="time-outline"
                inputType="time"
                value={toTimeInput(tripTime)}
                onChangeText={(text) => {
                  const parsed = parseTimeInput(text, tripTime);
                  if (parsed) setTripTime(parsed);
                }}
              />
            </>
          ) : null}

          {Platform.OS === "web" && !isWideLayout ? (
            <>
              <WebPickerField
                label="Pickup date"
                icon="calendar-outline"
                inputType="date"
                value={toDateInput(tripDate)}
                displayValue={formatDateLabel(tripDate)}
                minDate={toDateInput(minimumDate)}
                overlay
                onChangeText={(text) => {
                  const parsed = parseDateInput(text);
                  if (parsed) setTripDate(parsed);
                }}
              />
              <WebPickerField
                label="Pickup time"
                icon="time-outline"
                inputType="time"
                value={toTimeInput(tripTime)}
                displayValue={formatTimeLabel(tripTime)}
                overlay
                onChangeText={(text) => {
                  const parsed = parseTimeInput(text, tripTime);
                  if (parsed) setTripTime(parsed);
                }}
              />
            </>
          ) : null}

          {Platform.OS !== "web" ? (
            <>
              <NativePickerField
                label="Pickup date"
                icon="calendar-outline"
                displayValue={formatDateLabel(tripDate)}
                onPress={() => setActivePicker((current) => (current === "date" ? null : "date"))}
              />
              {activePicker === "date" && NativeDateTimePicker ? (
                <View className="gap-2">
                  <NativeDateTimePicker
                    value={tripDate}
                    mode="date"
                    minimumDate={minimumDate}
                    display={Platform.OS === "ios" ? "inline" : "default"}
                    onChange={handleNativeDate}
                  />
                </View>
              ) : null}
              <NativePickerField
                label="Pickup time"
                icon="time-outline"
                displayValue={formatTimeLabel(tripTime)}
                onPress={() => setActivePicker((current) => (current === "time" ? null : "time"))}
              />
              {activePicker === "time" && NativeDateTimePicker ? (
                <NativeDateTimePicker
                  value={tripTime}
                  mode="time"
                  is24Hour={false}
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={handleNativeTime}
                />
              ) : null}
            </>
          ) : null}
          <View
            className="flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-4"
            style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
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
                style={{ borderColor: LIGHT_BORDER }}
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
      </KeyboardAwareScrollView>

      {paySummary}
      {overlays}
    </View>
  );
}

/**
 * Wide layout, left column: the car and the package choices.
 *
 * @param {object} props
 * @param {object} props.car
 * @param {{ id: string, hoursLabel: string, price: number, description: string }[]} props.packages
 * @param {string} props.selectedId
 * @param {(id: string) => void} props.onSelectPackage
 */
function CarBookingWideLeft({ car, packages, selectedId, onSelectPackage }) {
  return (
    <View className="gap-5">
      <View className="gap-1">
        <Text className="text-2xl font-bold text-foreground">Book Car</Text>
        <Text className="text-xs text-muted">
          Chauffeur hire. The package price, hours, and kilometres are saved with this booking.
        </Text>
      </View>

      <View
        className="flex-row items-center gap-3 rounded-2xl border p-3"
        style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <View className="h-16 w-16 overflow-hidden rounded-xl bg-black">
          {car.photo_url ? (
            <Image source={{ uri: car.photo_url }} style={{ width: 64, height: 64 }} resizeMode="cover" />
          ) : (
            <View className="h-full w-full items-center justify-center">
              <Ionicons name="car-sport-outline" size={28} color={themeColors.muted} />
            </View>
          )}
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-base font-bold text-foreground" numberOfLines={1}>
            {car.car_name || "Car"}
          </Text>
          <Text className="mt-0.5 text-xs text-muted" numberOfLines={1}>
            {[car.brand_name, car.car_model].filter(Boolean).join(" · ") || "Chauffeur-driven car"}
          </Text>
        </View>
      </View>

      <View className="gap-3">
        <Text className="text-base font-bold text-foreground">Select Package</Text>
        <View className="gap-3">
          {packages.map((option) => {
            const isSelected = option.id === selectedId;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                onPress={() => onSelectPackage(option.id)}
                className={`rounded-2xl border p-4 ${isSelected ? "border-primary" : ""}`}
                style={isSelected ? { backgroundColor: HOME_SHELL_BACKGROUND } : { borderColor: LIGHT_BORDER }}
              >
                <Text className={`text-xs font-bold tracking-wide ${isSelected ? "text-primary" : "text-muted"}`}>
                  {option.hoursLabel}
                </Text>
                <Text className="mt-3 text-2xl font-bold text-foreground">{formatInr(option.price)}</Text>
                <Text className="mt-2 text-xs text-muted">{option.description}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/**
 * Wide layout, right column: pickup, schedule, and days.
 * Payment stays docked under this column.
 *
 * @param {object} props
 * @param {string} props.firstName
 * @param {string} props.lastName
 * @param {(value: string) => void} props.onChangeFirstName
 * @param {(value: string) => void} props.onChangeLastName
 * @param {string} props.pickup
 * @param {string} props.drop
 * @param {(value: string) => void} props.onChangePickup
 * @param {(value: string) => void} props.onChangeDrop
 * @param {import("react").RefObject<import("react-native").TextInput|null>} props.dropInputRef
 * @param {Date} props.tripDate
 * @param {Date} props.tripTime
 * @param {Date} props.minimumDate
 * @param {(date: Date) => void} props.onChangeTripDate
 * @param {(date: Date) => void} props.onChangeTripTime
 * @param {number} props.days
 * @param {import("react").Dispatch<import("react").SetStateAction<number>>} props.onChangeDays
 * @param {"date"|"time"|null} props.activePicker
 * @param {import("react").Dispatch<import("react").SetStateAction<"date"|"time"|null>>} props.onTogglePicker
 * @param {Function} props.onNativeDate
 * @param {Function} props.onNativeTime
 */
function CarBookingWideRight({
  firstName,
  lastName,
  onChangeFirstName,
  onChangeLastName,
  pickup,
  drop,
  onChangePickup,
  onChangeDrop,
  dropInputRef,
  tripDate,
  tripTime,
  minimumDate,
  onChangeTripDate,
  onChangeTripTime,
  days,
  onChangeDays,
  activePicker,
  onTogglePicker,
  onNativeDate,
  onNativeTime,
}) {
  return (
    <View className="gap-3">
      <Text className="text-base font-bold text-foreground">Trip Details</Text>
      <BookingClientNameFields
        firstName={firstName}
        lastName={lastName}
        onChangeFirstName={onChangeFirstName}
        onChangeLastName={onChangeLastName}
      />
      <AddressField
        label="Pickup location"
        icon="location-outline"
        value={pickup}
        placeholder="Where should the car arrive?"
        onChangeText={onChangePickup}
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => dropInputRef.current?.focus()}
      />
      <AddressField
        inputRef={dropInputRef}
        label="Drop location"
        icon="flag-outline"
        value={drop}
        placeholder="Where should the trip end?"
        onChangeText={onChangeDrop}
        returnKeyType="done"
      />
      {Platform.OS === "web" ? (
        <>
          <WebPickerField
            label="Pickup date"
            icon="calendar-outline"
            inputType="date"
            value={toDateInput(tripDate)}
            minDate={toDateInput(minimumDate)}
            onChangeText={(text) => {
              const parsed = parseDateInput(text);
              if (parsed) onChangeTripDate(parsed);
            }}
          />
          <WebPickerField
            label="Pickup time"
            icon="time-outline"
            inputType="time"
            value={toTimeInput(tripTime)}
            onChangeText={(text) => {
              const parsed = parseTimeInput(text, tripTime);
              if (parsed) onChangeTripTime(parsed);
            }}
          />
        </>
      ) : (
        <>
          <NativePickerField
            label="Pickup date"
            icon="calendar-outline"
            displayValue={formatDateLabel(tripDate)}
            onPress={() => onTogglePicker((current) => (current === "date" ? null : "date"))}
          />
          {activePicker === "date" && NativeDateTimePicker ? (
            <NativeDateTimePicker
              value={tripDate}
              mode="date"
              minimumDate={minimumDate}
              display={Platform.OS === "ios" ? "inline" : "default"}
              onChange={onNativeDate}
            />
          ) : null}
          <NativePickerField
            label="Pickup time"
            icon="time-outline"
            displayValue={formatTimeLabel(tripTime)}
            onPress={() => onTogglePicker((current) => (current === "time" ? null : "time"))}
          />
          {activePicker === "time" && NativeDateTimePicker ? (
            <NativeDateTimePicker
              value={tripTime}
              mode="time"
              is24Hour={false}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={onNativeTime}
            />
          ) : null}
        </>
      )}
      <View
        className="flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-4"
        style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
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
            onPress={() => onChangeDays((count) => Math.max(1, count - 1))}
            className={`h-9 w-9 items-center justify-center rounded-lg border active:opacity-80 ${
              days <= 1 ? "opacity-40" : ""
            }`}
            style={{ borderColor: LIGHT_BORDER }}
          >
            <Ionicons name="remove" size={18} color={PRIMARY} />
          </Pressable>
          <Text className="min-w-[20px] text-center text-lg font-bold text-foreground">{days}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase days"
            disabled={days >= 90}
            onPress={() => onChangeDays((count) => Math.min(90, count + 1))}
            className={`h-9 w-9 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 active:opacity-80 ${
              days >= 90 ? "opacity-40" : ""
            }`}
          >
            <Ionicons name="add" size={18} color={PRIMARY} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {"date"|"time"} props.inputType
 * @param {string} props.value
 * @param {string} [props.displayValue]
 * @param {string} [props.minDate]
 * @param {boolean} [props.overlay]
 * @param {(value: string) => void} props.onChangeText
 */
function WebPickerField({
  label,
  icon,
  inputType,
  value,
  displayValue,
  minDate,
  overlay = false,
  onChangeText,
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <View
        className="relative flex-row items-center gap-2 overflow-hidden rounded-xl border px-3 py-3"
        style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <Ionicons name={icon} size={18} color={themeColors.muted} />
        {overlay ? (
          <Text className="flex-1 text-sm text-foreground">{displayValue}</Text>
        ) : (
          <View className="min-h-[22px] flex-1 justify-center" />
        )}
        {overlay ? <Ionicons name="chevron-down" size={16} color={themeColors.muted} /> : null}
        {createElement("input", {
          type: inputType,
          value,
          min: inputType === "date" ? minDate : undefined,
          "aria-label": label,
          onChange: (event) => {
            if (event.target.value) onChangeText(event.target.value);
          },
          style: overlay
            ? {
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: "100%",
                height: "100%",
                opacity: 0,
                cursor: "pointer",
              }
            : {
                position: "absolute",
                left: 40,
                right: 12,
                width: "auto",
                border: "none",
                background: "transparent",
                fontSize: 14,
                color: themeColors.foreground,
              },
        })}
      </View>
    </View>
  );
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.displayValue
 * @param {() => void} props.onPress
 */
function NativePickerField({ label, icon, displayValue, onPress }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className="flex-row items-center gap-2 rounded-xl border px-3 py-3 active:opacity-90"
        style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <Ionicons name={icon} size={18} color={themeColors.muted} />
        <Text className="flex-1 text-sm text-foreground">{displayValue}</Text>
        <Ionicons name="chevron-down" size={16} color={themeColors.muted} />
      </Pressable>
    </View>
  );
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.value
 * @param {string} props.placeholder
 * @param {(value: string) => void} props.onChangeText
 * @param {"done"|"next"|"go"|"search"|"send"} [props.returnKeyType]
 * @param {boolean} [props.blurOnSubmit]
 * @param {() => void} [props.onSubmitEditing]
 */
function AddressField({
  inputRef,
  label,
  icon,
  value,
  placeholder,
  onChangeText,
  returnKeyType = "done",
  blurOnSubmit = true,
  onSubmitEditing,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [pickedLabel, setPickedLabel] = useState("");
  const blurTimer = useRef(null);
  const searchEnabled = isFocused && value.trim() !== pickedLabel;
  const { places, isLoading } = usePlacesSearch(value, { enabled: searchEnabled });
  const showPlaces = searchEnabled && (isLoading || places.length > 0);

  function choosePlace(place) {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setPickedLabel(place.label);
    onChangeText(place.label);
    setIsFocused(false);
  }

  return (
    <View className="gap-1.5" style={{ zIndex: isFocused ? 20 : 1 }}>
      <Text className="text-[11px] font-semibold text-muted">{label}</Text>
      <View
        className="flex-row items-center gap-2 rounded-xl border px-3 py-3"
        style={{ borderColor: LIGHT_BORDER, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <Ionicons name={icon} size={18} color={themeColors.muted} />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setIsFocused(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setIsFocused(false), 200);
          }}
          placeholder={placeholder}
          placeholderTextColor={themeColors.muted}
          returnKeyType={returnKeyType}
          blurOnSubmit={blurOnSubmit}
          onSubmitEditing={onSubmitEditing}
          className="min-h-[22px] flex-1 text-sm text-foreground"
        />
      </View>
      {showPlaces ? (
        <View
          className="overflow-hidden rounded-xl border"
          style={{ borderColor: LIGHT_BORDER, backgroundColor: themeColors.background }}
        >
          {isLoading && places.length === 0 ? (
            <Text className="px-3 py-3 text-sm text-muted">Searching places…</Text>
          ) : null}
          {places.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              onPressIn={() => choosePlace(place)}
              onPress={() => choosePlace(place)}
              className="border-b px-3 py-3 active:opacity-90"
              style={{ borderBottomColor: LIGHT_BORDER }}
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
