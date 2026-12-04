import { Ionicons } from "@expo/vector-icons";
import { createElement, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePlacesSearch } from "../../hooks/usePlacesSearch";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import { formatBookingAmount, formatBookingWhen } from "../../lib/bookingDisplay";
import Toast from "../../lib/toast";

/** @type {typeof import("@react-native-community/datetimepicker").default | null} */
const NativeDateTimePicker =
  Platform.OS === "web"
    ? null
    : require("@react-native-community/datetimepicker").default;

/**
 * @typedef {object} WishlistPackage
 * @property {string} id
 * @property {string} label
 * @property {number|undefined} hours
 * @property {number|null} price Whole rupees for one person.
 */

/**
 * Event rates scale linearly from the 8-hour price, as on the booking page.
 *
 * @param {"event"|"permanent"} category
 * @param {number|null} basePrice
 * @returns {WishlistPackage[]}
 */
export function buildWishlistPackages(category, basePrice) {
  const hasPrice = typeof basePrice === "number";

  if (category === "permanent") {
    return [
      { id: "monthly", label: "Monthly", hours: undefined, price: hasPrice ? basePrice : null },
      {
        id: "trial",
        label: "7-Day trial",
        hours: undefined,
        price: hasPrice ? Math.round(basePrice * 0.35) : null,
      },
    ];
  }

  return [8, 12, 24].map((hours) => ({
    id: `${hours}hr`,
    label: `${hours} Hr`,
    hours,
    price: hasPrice ? Math.round((basePrice / 8) * hours) : null,
  }));
}

/**
 * @returns {Date}
 */
function defaultStartDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(18, 0, 0, 0);
  return date;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * @param {Date} date
 * @returns {string}
 */
function toTimeInputValue(date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * @param {string} value
 * @param {Date} current
 * @returns {Date | null}
 */
function applyDateInput(value, current) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const next = new Date(current);
  next.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(next.getTime()) ? null : next;
}

/**
 * @param {string} value
 * @param {Date} current
 * @returns {Date | null}
 */
function applyTimeInput(value, current) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const next = new Date(current);
  next.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return Number.isNaN(next.getTime()) ? null : next;
}

/**
 * @param {Date} start
 * @param {WishlistPackage} selected
 * @param {"event"|"permanent"} category
 * @returns {Date}
 */
function computeEnd(start, selected, category) {
  const end = new Date(start);
  if (category === "permanent") {
    if (selected.id === "trial") end.setDate(end.getDate() + 7);
    else end.setMonth(end.getMonth() + 1);
    return end;
  }
  end.setHours(end.getHours() + (selected.hours ?? 8));
  return end;
}

/**
 * Google city autocomplete, same cities-only search as the booking screen.
 *
 * @param {object} props
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {string} props.savedLocation
 * @returns {import("react").ReactElement}
 */
function CitySearchField({ value, onChangeText, savedLocation }) {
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
    if (!savedLocation) return;
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setPickedLabel(savedLocation);
    onChangeText(savedLocation);
    setIsFocused(false);
  }

  return (
    <View className="gap-1.5" style={{ zIndex: isFocused ? 20 : 1 }}>
      <Text className="text-[11px] font-medium text-neutral-400">City</Text>
      <View className="min-h-[44px] flex-row items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3">
        <Ionicons name="location-outline" size={16} color="#A3A3A3" />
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
          maxLength={255}
          placeholder="Search city"
          placeholderTextColor="#A3A3A3"
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          blurOnSubmit
          className="min-h-[22px] flex-1 text-[13px] text-neutral-900"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use saved location"
          onPress={useSavedLocation}
          className="active:opacity-80"
        >
          <Ionicons name="locate-outline" size={18} color="#F5B400" />
        </Pressable>
      </View>
      {showPlaces ? (
        <View className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          {isLoading && places.length === 0 ? (
            <Text className="px-3 py-3 text-sm text-neutral-400">Searching cities…</Text>
          ) : null}
          {places.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              onPressIn={() => choosePlace(place)}
              onPress={() => choosePlace(place)}
              className="border-b border-neutral-100 px-3 py-3 active:opacity-90"
            >
              <Text className="text-sm font-semibold text-neutral-900">{place.mainText}</Text>
              {place.secondaryText ? (
                <Text className="mt-0.5 text-xs text-neutral-400">{place.secondaryText}</Text>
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
 * @param {string} props.label
 * @param {keyof typeof Ionicons.glyphMap} props.icon
 * @param {string} props.displayValue
 * @param {string} [props.inputType]
 * @param {string} [props.inputValue]
 * @param {string} [props.minDate]
 * @param {(value: string) => void} [props.onWebChange]
 * @param {() => void} [props.onPress]
 */
function DateTimeField({
  label,
  icon,
  displayValue,
  inputType,
  inputValue,
  minDate,
  onWebChange,
  onPress,
}) {
  return (
    <View className="min-w-0 flex-1 gap-1.5">
      <Text className="text-[11px] font-medium text-neutral-400">{label}</Text>
      {Platform.OS === "web" && onWebChange ? (
        <View className="min-h-[44px] flex-row items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3">
          <Ionicons name={icon} size={16} color="#A3A3A3" />
          {createElement("input", {
            type: inputType,
            value: inputValue,
            min: inputType === "date" ? minDate : undefined,
            "aria-label": label,
            onChange: (event) => {
              const next = event.target.value;
              if (next) onWebChange(next);
            },
            style: {
              flex: 1,
              width: "100%",
              minHeight: 44,
              border: "none",
              outline: "none",
              background: "transparent",
              fontSize: 13,
              color: "#171717",
              cursor: "pointer",
            },
          })}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          className="min-h-[44px] flex-row items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 active:opacity-80"
        >
          <Ionicons name={icon} size={16} color="#A3A3A3" />
          <Text className="flex-1 text-[13px] text-neutral-900">{displayValue}</Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * Details sheet shown before a bodyguard is added to the wishlist.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {() => void} props.onClose
 * @param {string} props.name
 * @param {"event"|"permanent"} props.category
 * @param {number|null} props.basePrice
 * @param {string} props.defaultLocation
 * @param {boolean} props.isSubmitting
 * @param {(details: {
 *   package: WishlistPackage,
 *   hours?: number,
 *   bookingStart: string,
 *   bookingEnd: string,
 *   location: string,
 *   notes: string,
 * }) => void} props.onSubmit
 * @returns {import("react").ReactElement}
 */
export default function AddToWishlistSheet({
  visible,
  onClose,
  name,
  category,
  basePrice,
  defaultLocation,
  isSubmitting,
  onSubmit,
}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const packages = useMemo(
    () => buildWishlistPackages(category, basePrice),
    [category, basePrice],
  );
  const [packageId, setPackageId] = useState(packages[0].id);
  const [startAt, setStartAt] = useState(defaultStartDate);
  const [location, setLocation] = useState(defaultLocation);
  const [notes, setNotes] = useState("");
  /** @type {["date"|"time"|null, Function]} */
  const [activePicker, setActivePicker] = useState(null);

  useEffect(() => {
    if (!visible) return;
    setPackageId(packages[0].id);
    setStartAt(defaultStartDate());
    setLocation(defaultLocation);
    setNotes("");
    setActivePicker(null);
  }, [visible, packages, defaultLocation]);

  const selected = packages.find((option) => option.id === packageId) ?? packages[0];
  const endAt = useMemo(
    () => computeEnd(startAt, selected, category),
    [startAt, selected, category],
  );
  const total = selected.price;
  const minDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }, []);
  const startLabel = formatBookingWhen(startAt);
  const endLabel = formatBookingWhen(endAt);

  const handleSubmit = () => {
    const trimmedLocation = location.trim();
    if (!trimmedLocation) {
      Toast.show({
        type: "error",
        text1: "City is required",
      });
      return;
    }
    if (!(endAt > startAt)) {
      Toast.show({
        type: "error",
        text1: "End must be after start",
      });
      return;
    }

    onSubmit({
      package: selected,
      hours: selected.hours,
      bookingStart: startAt.toISOString(),
      bookingEnd: endAt.toISOString(),
      location: trimmedLocation,
      notes: notes.trim(),
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <View className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close add to wishlist"
          onPress={onClose}
          className="absolute inset-0 bg-black/50"
        />
        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-end">
        <View
          className={`w-full bg-white px-6 pt-5 ${
            isWeb ? "mb-6 rounded-3xl" : "rounded-t-3xl"
          }`}
          style={{
            maxWidth: isWeb ? 520 : undefined,
            maxHeight: "90%",
            paddingBottom: Math.max(insets.bottom, 20),
          }}
        >
          <View className="mb-4 flex-row items-start justify-between">
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-bold text-neutral-900">Add to wishlist</Text>
              <Text className="mt-0.5 text-sm text-neutral-400" numberOfLines={1}>
                {name}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100"
            >
              <Ionicons name="close" size={18} color="#737373" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-4 pb-2"
          >
            <View className="gap-1.5">
              <Text className="text-[11px] font-medium text-neutral-400">Package</Text>
              <View className="flex-row flex-wrap gap-2">
                {packages.map((option) => {
                  const active = option.id === selected.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setPackageId(option.id)}
                      className={`rounded-2xl border px-4 py-2.5 ${
                        active
                          ? "border-neutral-900 bg-neutral-900"
                          : "border-neutral-200 bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[13px] font-semibold ${
                          active ? "text-white" : "text-neutral-900"
                        }`}
                      >
                        {option.label}
                      </Text>
                      <Text
                        className={`mt-0.5 text-[11px] ${
                          active ? "text-white/70" : "text-neutral-400"
                        }`}
                      >
                        {option.price === null
                          ? "On request"
                          : formatBookingAmount(option.price)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="flex-row gap-2">
              <DateTimeField
                label="Start date"
                icon="calendar-outline"
                displayValue={startLabel.date}
                inputType="date"
                inputValue={toDateInputValue(startAt)}
                minDate={toDateInputValue(minDate)}
                onWebChange={(value) => {
                  const next = applyDateInput(value, startAt);
                  if (next) setStartAt(next);
                }}
                onPress={() => setActivePicker("date")}
              />
              <DateTimeField
                label="Start time"
                icon="time-outline"
                displayValue={startLabel.time || toTimeInputValue(startAt)}
                inputType="time"
                inputValue={toTimeInputValue(startAt)}
                onWebChange={(value) => {
                  const next = applyTimeInput(value, startAt);
                  if (next) setStartAt(next);
                }}
                onPress={() => setActivePicker("time")}
              />
            </View>

            {activePicker && NativeDateTimePicker ? (
              <View className="gap-2">
                <NativeDateTimePicker
                  value={startAt}
                  mode={activePicker}
                  minimumDate={activePicker === "date" ? minDate : undefined}
                  display={
                    Platform.OS === "ios"
                      ? activePicker === "date"
                        ? "inline"
                        : "spinner"
                      : "default"
                  }
                  is24Hour={false}
                  themeVariant="light"
                  onChange={(event, selected) => {
                    if (Platform.OS === "android") setActivePicker(null);
                    if (event.type === "dismissed") {
                      if (Platform.OS === "ios") setActivePicker(null);
                      return;
                    }
                    if (!selected) return;
                    const next = new Date(startAt);
                    if (activePicker === "time") {
                      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
                    } else {
                      next.setFullYear(
                        selected.getFullYear(),
                        selected.getMonth(),
                        selected.getDate(),
                      );
                    }
                    setStartAt(next);
                  }}
                />
                {Platform.OS === "ios" ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setActivePicker(null)}
                    className="self-end active:opacity-80"
                  >
                    <Text className="text-sm font-semibold text-neutral-900">Done</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <View className="rounded-2xl border border-neutral-100 bg-neutral-50 px-3 py-2.5">
              <View className="flex-row items-center justify-between py-0.5">
                <Text className="text-[11px] font-medium text-neutral-400">Hours</Text>
                <Text className="text-[13px] font-medium text-neutral-900">
                  {typeof selected.hours === "number" ? `${selected.hours} hrs` : selected.label}
                </Text>
              </View>
              <View className="flex-row items-center justify-between py-0.5">
                <Text className="text-[11px] font-medium text-neutral-400">End</Text>
                <Text className="text-[13px] font-medium text-neutral-900">
                  {endLabel.combined}
                </Text>
              </View>
            </View>

            <CitySearchField
              value={location}
              onChangeText={setLocation}
              savedLocation={defaultLocation}
            />

            <View className="gap-1.5">
              <Text className="text-[11px] font-medium text-neutral-400">Notes</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                maxLength={500}
                multiline
                placeholder="Anything we should know? (optional)"
                placeholderTextColor="#A3A3A3"
                className="min-h-[72px] rounded-2xl border border-neutral-200 bg-white px-3 py-2.5 text-[13px] text-neutral-900"
                style={{ textAlignVertical: "top" }}
              />
            </View>
          </ScrollView>

          <View className="mt-4 flex-row items-center justify-between border-t border-neutral-100 pt-4">
            <View>
              <Text className="text-[11px] font-medium text-neutral-400">Total</Text>
              <Text className="text-lg font-bold text-neutral-900">
                {total === null ? "On request" : formatBookingAmount(total)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add to wishlist"
              disabled={isSubmitting}
              onPress={handleSubmit}
              className={`min-h-[44px] flex-row items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-5 ${
                isSubmitting ? "opacity-60" : "active:opacity-90"
              }`}
            >
              <Ionicons name="heart-outline" size={16} color="#FFFFFF" />
              <Text className="text-[13px] font-semibold text-white">
                {isSubmitting ? "Adding…" : "Add to wishlist"}
              </Text>
            </Pressable>
          </View>
        </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}
