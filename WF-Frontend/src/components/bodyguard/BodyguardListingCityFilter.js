import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAvailableCities } from "../../api/bodyguard.api";
import { getCarCities } from "../../api/car.api";
import { WEB_MAX_CONTENT_WIDTH } from "../../lib/responsiveSize";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import Input from "../ui/input";

const ALL_LOCATIONS_VALUE = "";

/**
 * @param {string|null|undefined} city
 * @returns {string}
 */
function formatCityLabel(city) {
  const trimmed = typeof city === "string" ? city.trim() : "";
  return trimmed || "All locations";
}

/**
 * City picker for bodyguard listing — only cities that have profiles for the
 * active sub-category can be selected.
 *
 * @param {object} props
 * @param {string|null} props.selectedCity
 * @param {(city: string|null) => void} props.onSelectedCityChange
 * @param {string} [props.subCategory] - armed / unarmed, or a car sub-category slug.
 * @param {string} [props.category] - also narrows which cities are listed.
 * @param {"bodyguard"|"security_guard"|"car"} [props.product="bodyguard"]
 * @param {string} [props.noun="bodyguards"]
 * @returns {import("react").ReactElement|null}
 */
export default function BodyguardListingCityFilter({
  selectedCity,
  onSelectedCityChange,
  subCategory,
  category,
  product = "bodyguard",
  noun = "bodyguards",
}) {
  const insets = useSafeAreaInsets();
  const isWideLayout = useIsWideAppLayout();
  const { height: windowHeight } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const [sheetVisible, setSheetVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cityNames, setCityNames] = useState([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const openSheet = useCallback(() => {
    setSearchQuery("");
    setLoadError(null);
    setSheetVisible(true);
  }, []);

  const closeSheet = useCallback(() => {
    setSheetVisible(false);
    setSearchQuery("");
  }, []);

  useEffect(() => {
    if (!sheetVisible) return;

    let cancelled = false;
    setLoadingCities(true);
    setLoadError(null);

    void (async () => {
      try {
        const cities =
          product === "car"
            ? await getCarCities({
                category,
                sub_category: subCategory,
              })
            : await getAvailableCities({
                product,
                sub_category: subCategory,
                category,
              });
        if (!cancelled) setCityNames(cities);
      } catch (error) {
        if (!cancelled) {
          setCityNames([]);
          setLoadError(
            error instanceof Error ? error.message : "Could not load cities.",
          );
        }
      } finally {
        if (!cancelled) setLoadingCities(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [product, subCategory, category, sheetVisible]);

  const filteredCities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return cityNames;
    return cityNames.filter((name) => name.toLowerCase().includes(query));
  }, [cityNames, searchQuery]);

  const handleSelectCity = useCallback(
    (city) => {
      const trimmed = typeof city === "string" ? city.trim() : "";
      onSelectedCityChange(trimmed || null);
      closeSheet();
    },
    [closeSheet, onSelectedCityChange],
  );

  const listMaxHeight = isWideLayout
    ? 320
    : Math.max(180, Math.min(windowHeight * 0.4, 360));

  return (
    <>
      {isWideLayout ? (
        <View className="flex-row items-center justify-between gap-3 px-4 py-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Ionicons name="location-outline" size={18} color="#F5B400" />
            <Text className="text-sm text-muted" numberOfLines={1}>
              Showing {noun} in{" "}
              <Text className="font-semibold text-foreground">
                {formatCityLabel(selectedCity)}
              </Text>
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change city"
            onPress={openSheet}
            className="shrink-0 flex-row items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 active:opacity-80"
          >
            <Text className="text-xs font-semibold text-primary">Change city</Text>
            <Ionicons name="chevron-down" size={14} color="#F5B400" />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`City: ${formatCityLabel(selectedCity)}. Change city`}
          onPress={openSheet}
          className="mx-3 mb-1.5 flex-row items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 active:opacity-80"
        >
          <Ionicons name="location" size={16} color="#F5B400" />
          <View className="min-w-0 flex-1">
            <Text
              className="text-[10px] font-semibold uppercase tracking-wider text-muted"
              numberOfLines={1}
            >
              Showing {noun} in
            </Text>
            <Text
              className="text-sm font-bold text-foreground"
              numberOfLines={1}
            >
              {formatCityLabel(selectedCity)}
            </Text>
          </View>
          <View className="shrink-0 flex-row items-center gap-0.5">
            <Text className="text-xs font-semibold text-primary">Change</Text>
            <Ionicons name="chevron-down" size={14} color="#F5B400" />
          </View>
        </Pressable>
      )}

      <Modal
        visible={sheetVisible}
        transparent
        animationType={isWeb ? "none" : "slide"}
        onRequestClose={closeSheet}
      >
        <View className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close city filter"
            onPress={closeSheet}
            className="absolute inset-0 bg-black/60"
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            className="flex-1 items-center justify-end"
          >
          <View
            className={`w-full bg-background px-4 pt-3 ${
              isWeb
                ? "mb-6 rounded-3xl border border-white/10"
                : "rounded-t-3xl border-t border-white/10"
            }`}
            style={{
              maxWidth: isWeb ? WEB_MAX_CONTENT_WIDTH : undefined,
              paddingBottom: Math.max(insets.bottom, isWeb ? 16 : 20),
            }}
          >
            <View className="mb-4 self-center h-1 w-10 rounded-full bg-white/20" />

            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-foreground">
                Choose city
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={closeSheet}
                hitSlop={12}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface"
              >
                <Ionicons name="close" size={20} color="#9CA3AF" />
              </Pressable>
            </View>

            {(
              <>
                <View className="relative mb-3">
                  <Input
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search city..."
                    autoCorrect={false}
                    autoCapitalize="words"
                    returnKeyType="search"
                    className="pr-11"
                  />
                  <View className="pointer-events-none absolute right-4 top-0 h-full justify-center">
                    <Ionicons name="search" size={18} color="#9CA3AF" />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleSelectCity(ALL_LOCATIONS_VALUE)}
                  className={`mb-2 flex-row items-center justify-between rounded-2xl border px-4 py-4 active:opacity-80 ${
                    !selectedCity
                      ? "border-primary/40 bg-primary/10"
                      : "border-transparent bg-surface"
                  }`}
                >
                  <Text
                    className={`text-base ${
                      !selectedCity ? "font-semibold text-primary" : "text-foreground"
                    }`}
                  >
                    All locations
                  </Text>
                  {!selectedCity ? (
                    <Ionicons name="checkmark-circle" size={22} color="#F5B400" />
                  ) : null}
                </Pressable>

                {loadError ? (
                  <Text className="mb-2 text-sm text-red-400">{loadError}</Text>
                ) : null}

                {loadingCities ? (
                  <View className="items-center py-8">
                    <BubbleBufferLoader />
                  </View>
                ) : filteredCities.length === 0 ? (
                  <View className="items-center rounded-2xl bg-surface px-4 py-8">
                    <Ionicons name="search-outline" size={28} color="#9CA3AF" />
                    <Text className="mt-3 text-center text-base text-muted">
                      {searchQuery.trim()
                        ? `No cities match "${searchQuery.trim()}"`
                        : "No cities available for this category yet."}
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredCities}
                    keyExtractor={(item) => item}
                    style={{ maxHeight: listMaxHeight }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item }) => {
                      const isSelected =
                        typeof selectedCity === "string" &&
                        selectedCity.trim().toLowerCase() === item.toLowerCase();

                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          onPress={() => handleSelectCity(item)}
                          className={`mb-2 flex-row items-center justify-between rounded-2xl border px-4 py-4 active:opacity-80 ${
                            isSelected
                              ? "border-primary/40 bg-primary/10"
                              : "border-transparent bg-surface"
                          }`}
                        >
                          <Text
                            className={`flex-1 pr-3 text-base ${
                              isSelected
                                ? "font-semibold text-primary"
                                : "text-foreground"
                            }`}
                          >
                            {item}
                          </Text>
                          {isSelected ? (
                            <Ionicons
                              name="checkmark-circle"
                              size={22}
                              color="#F5B400"
                            />
                          ) : null}
                        </Pressable>
                      );
                    }}
                  />
                )}
              </>
            )}
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}
