import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import BookingFilterSelect from "../bookings/BookingFilterSelect";

/** @type {{ city: string, type: string, category: string, subCategory: string, vendor: string }} */
export const EMPTY_ADMIN_FILTERS = {
  city: "",
  type: "",
  category: "",
  subCategory: "",
  vendor: "",
};

/** @type {typeof EMPTY_ADMIN_FILTERS} */
export const EMPTY_ADMIN_BODYGUARD_FILTERS = EMPTY_ADMIN_FILTERS;

const VALUE_LABELS = {
  free: "Free",
  paid: "Paid",
  in_house: "In-house",
  permanent: "Permanent",
  event: "Event",
  armed: "Armed",
  unarmed: "Unarmed",
};

/**
 * @param {unknown} filters
 * @returns {boolean}
 */
export function isAdminFiltersActive(filters) {
  if (!filters || typeof filters !== "object") return false;
  return Boolean(
    filters.city ||
      filters.type ||
      filters.category ||
      filters.subCategory ||
      filters.vendor,
  );
}

/** @type {typeof isAdminFiltersActive} */
export const isAdminBodyguardFiltersActive = isAdminFiltersActive;

/**
 * @param {string[]} values
 * @param {string} allLabel
 * @returns {{ label: string, value: string }[]}
 */
function optionItems(values, allLabel) {
  const items = [{ label: allLabel, value: "" }];
  const seen = new Set();
  for (const value of values) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    items.push({
      value: trimmed,
      label: VALUE_LABELS[trimmed] ?? trimmed,
    });
  }
  return items;
}

/**
 * @param {object} props
 * @param {string} props.label
 * @param {import("react").ReactNode} props.children
 * @param {string} [props.className=""]
 * @returns {import("react").ReactElement}
 */
function FilterField({ label, children, className = "" }) {
  return (
    <View className={`gap-1.5 ${className}`}>
      <Text className="text-[11px] font-medium text-neutral-400">{label}</Text>
      {children}
    </View>
  );
}

/**
 * Admin directory filters. `entity_type` chooses the add action:
 * bodyguard keeps the existing profile screen, car opens car options
 * loaded from the car filters API.
 *
 * @param {object} props
 * @param {"bodyguard"|"car"|string} [props.entityType="bodyguard"]
 * @param {"real"|"dummy"} [props.catalog="real"]
 * @param {boolean} [props.compact=false]
 * @param {string} props.query
 * @param {(value: string) => void} props.onQueryChange
 * @param {() => void} props.onSubmitSearch
 * @param {{ city: string, type: string, category: string, subCategory: string, vendor: string }} props.draft
 * @param {(next: object) => void} props.onDraftChange
 * @param {() => void} props.onApply
 * @param {{ cities: string[], types: string[], categories: string[], sub_categories: string[], vendors?: string[] }} props.options
 * @param {boolean} [props.optionsLoading=false]
 * @param {string|null} [props.optionsError]
 * @param {() => void} [props.onRetryOptions]
 * @param {() => void} [props.onAddProfile]
 * @param {() => void} [props.onAddCar]
 * @param {boolean} [props.showType]
 * @returns {import("react").ReactElement}
 */
export default function AdminFilters({
  entityType = "bodyguard",
  catalog: _catalog = "real",
  compact = false,
  query,
  onQueryChange,
  onSubmitSearch,
  draft,
  onDraftChange,
  onApply,
  options,
  optionsLoading = false,
  optionsError = null,
  onRetryOptions,
  onAddProfile,
  onAddCar,
  showType,
}) {
  const isCar = entityType === "car";
  const typeVisible = showType ?? !isCar;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const filtersActive = isAdminFiltersActive(draft);
  const cities = optionItems(options?.cities ?? [], "All cities");
  const types = optionItems(options?.types ?? [], "All types");
  const categories = optionItems(options?.categories ?? [], "All categories");
  const subCategories = optionItems(
    options?.sub_categories ?? [],
    "All sub-categories",
  );
  const vendors = optionItems(options?.vendors ?? [], "All vendors");

  const applyAndClose = () => {
    onApply();
    setFiltersOpen(false);
  };

  const clearSheetFilters = () => {
    onDraftChange({ ...EMPTY_ADMIN_FILTERS });
  };

  const openAdd = () => {
    if (isCar) {
      onAddCar?.();
      return;
    }
    onAddProfile?.();
  };

  const addProfileButton = isCar || onAddProfile ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isCar ? "Add car" : "Add profile"}
      onPress={openAdd}
      className={`items-center justify-center border border-neutral-900 bg-white ${
        compact ? "" : "min-h-[42px] flex-row gap-1.5 rounded-2xl px-3.5"
      }`}
      style={
        compact
          ? { width: 44, height: 44, borderRadius: 22, flexGrow: 0, flexShrink: 0 }
          : undefined
      }
    >
      <Ionicons name="add" size={compact ? 22 : 16} color="#171717" />
      {compact ? null : (
        <Text className="text-[13px] font-semibold text-neutral-900">
          {isCar ? "Add car" : "Add"}
        </Text>
      )}
    </Pressable>
  ) : null;

  const applyButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Apply filters"
      onPress={compact ? applyAndClose : onApply}
      className={`flex-row items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-4 ${
        compact ? "min-h-[44px]" : "min-h-[42px]"
      }`}
    >
      {compact ? (
        <Ionicons name="funnel-outline" size={16} color="#FFFFFF" />
      ) : null}
      <Text className="text-[13px] font-semibold text-white">
        {compact ? "Apply filters" : "Apply"}
      </Text>
    </Pressable>
  );

  const searchInput = (tall) => (
    <View className="flex-row items-center rounded-2xl border border-neutral-200 bg-white px-3">
      <Ionicons name="search-outline" size={18} color="#A3A3A3" />
      <TextInput
        value={query}
        onChangeText={onQueryChange}
        onSubmitEditing={onSubmitSearch}
        returnKeyType="search"
          placeholder="Name, codename, or id"
        placeholderTextColor="#A3A3A3"
        className={`flex-1 px-2 py-2 text-[13px] text-neutral-900 ${
          tall ? "min-h-[44px]" : "min-h-[42px]"
        }`}
      />
    </View>
  );

  const filterFields = (
    <>
      <FilterField label="City" className={compact ? "" : "w-[160px]"}>
        <BookingFilterSelect
          compact={compact}
          searchable
          searchPlaceholder="Search city"
          value={draft.city}
          onValueChange={(city) => onDraftChange({ ...draft, city })}
          items={cities}
          placeholder="All cities"
        />
      </FilterField>
      {isCar ? (
        <FilterField label="Vendor" className={compact ? "" : "w-[180px]"}>
          <BookingFilterSelect
            compact={compact}
            searchable
            searchPlaceholder="Search vendor"
            value={draft.vendor ?? ""}
            onValueChange={(vendor) => onDraftChange({ ...draft, vendor })}
            items={vendors}
            placeholder="All vendors"
          />
        </FilterField>
      ) : null}
      {typeVisible ? (
        <FilterField label="Type" className={compact ? "" : "w-[140px]"}>
          <BookingFilterSelect
            compact={compact}
            value={draft.type}
            onValueChange={(type) => onDraftChange({ ...draft, type })}
            items={types}
            placeholder="All types"
          />
        </FilterField>
      ) : null}
      <FilterField label="Category" className={compact ? "" : "w-[160px]"}>
        <BookingFilterSelect
          compact={compact}
          value={draft.category}
          onValueChange={(category) => onDraftChange({ ...draft, category })}
          items={categories}
          placeholder="All categories"
        />
      </FilterField>
      <FilterField label="Sub-category" className={compact ? "" : "w-[180px]"}>
        <BookingFilterSelect
          compact={compact}
          value={draft.subCategory}
          onValueChange={(subCategory) =>
            onDraftChange({ ...draft, subCategory })
          }
          items={subCategories}
          placeholder="All sub-categories"
        />
      </FilterField>
    </>
  );

  const optionsNotice = optionsError ? (
    <Pressable
      accessibilityRole="button"
      onPress={onRetryOptions}
      className="self-start active:opacity-80"
    >
      <Text className="text-xs text-neutral-500">
        {optionsError} Tap to retry.
      </Text>
    </Pressable>
  ) : optionsLoading ? (
    <Text className="text-xs text-neutral-400">Loading filter options…</Text>
  ) : null;

  if (compact) {
    return (
      <View className="gap-3">
        <FilterField label="Search">
          <View className="flex-row items-center gap-2">
            <View className="min-w-0 flex-1">{searchInput(true)}</View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open filters"
              onPress={() => setFiltersOpen(true)}
              className="h-[44px] flex-row items-center gap-1.5 rounded-2xl bg-neutral-900 px-3.5"
            >
              <Ionicons name="options-outline" size={18} color="#FFFFFF" />
              <Text className="text-[13px] font-semibold text-white">Filters</Text>
              {filtersActive ? (
                <View className="h-1.5 w-1.5 rounded-full bg-white" />
              ) : null}
            </Pressable>
            {addProfileButton}
          </View>
        </FilterField>
        {optionsNotice}

        <Modal
          visible={filtersOpen}
          transparent
          animationType="none"
          onRequestClose={() => setFiltersOpen(false)}
        >
          <View className="flex-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              onPress={() => setFiltersOpen(false)}
              className="absolute inset-0 bg-black/50"
            />
            <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-end">
            <View
              className="mb-0 w-full rounded-t-3xl bg-white px-5 pt-4"
              style={{
                maxHeight: "88%",
                paddingBottom: Math.max(insets.bottom, 16),
              }}
            >
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="text-lg font-bold text-neutral-900">Filters</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setFiltersOpen(false)}
                  className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100"
                >
                  <Ionicons name="close" size={18} color="#737373" />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="gap-3"
              >
                {filterFields}
              </ScrollView>

              <View className="mt-4 gap-2">
                {applyButton}
                {filtersActive ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={clearSheetFilters}
                    className="min-h-[44px] items-center justify-center"
                  >
                    <Text className="text-sm font-semibold text-neutral-500">
                      Clear filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            </KeyboardAwareScrollView>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-end gap-x-2 gap-y-3">
        <FilterField label="Search" className="min-w-[220px] flex-1">
          {searchInput(false)}
        </FilterField>
        {filterFields}
        <FilterField label="Apply">{applyButton}</FilterField>
        {addProfileButton ? (
          <FilterField label={isCar ? "Car" : "Profile"}>{addProfileButton}</FilterField>
        ) : null}
      </View>
      {optionsNotice}
    </View>
  );
}
