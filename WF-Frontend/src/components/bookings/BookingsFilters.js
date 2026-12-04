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
import {
  BOOKING_STATUS_OPTIONS,
  EMPTY_BOOKING_FILTERS,
  ENTITY_FILTER_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  isBookingFiltersActive,
} from "../../lib/bookingDisplay";
import BookingFilterSelect from "./BookingFilterSelect";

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
 * @param {object} props
 * @param {boolean} [props.compact=false]
 * @param {{ search: string; entityType: string; status: string; paymentStatus: string } | { bookingId: string; invoiceNo: string; id: string }} props.draft
 * @param {(next: object) => void} props.onDraftChange
 * @param {() => void} props.onApply
 * @param {boolean} [props.isAdmin=false]
 * @returns {import("react").ReactElement}
 */
export default function BookingsFilters({
  compact = false,
  draft,
  onDraftChange,
  onApply,
  isAdmin = false,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const filtersActive = isAdmin
    ? Boolean(draft.bookingId?.trim() || draft.invoiceNo?.trim() || draft.id?.trim())
    : isBookingFiltersActive({
        ...draft,
        search: "",
      });

  const applyAndClose = () => {
    onApply();
    setFiltersOpen(false);
  };

  const clearSheetFilters = () => {
    if (isAdmin) {
      onDraftChange({ bookingId: "", invoiceNo: "", id: "" });
      return;
    }
    onDraftChange({
      ...draft,
      entityType: EMPTY_BOOKING_FILTERS.entityType,
      status: EMPTY_BOOKING_FILTERS.status,
      paymentStatus: EMPTY_BOOKING_FILTERS.paymentStatus,
    });
  };

  const textField = (value, onChangeText, placeholder, tall) => (
    <View className="flex-row items-center rounded-2xl border border-neutral-200 bg-white px-3">
      <Ionicons name="search-outline" size={18} color="#A3A3A3" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onApply}
        returnKeyType="search"
        placeholder={placeholder}
        placeholderTextColor="#A3A3A3"
        autoCapitalize="none"
        className={`flex-1 px-2 py-2 text-[13px] text-neutral-900 ${
          tall ? "min-h-[44px]" : "min-h-[42px]"
        }`}
      />
    </View>
  );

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
        value={draft.search}
        onChangeText={(search) => onDraftChange({ ...draft, search })}
        onSubmitEditing={onApply}
        returnKeyType="search"
        placeholder="Booking ID or service..."
        placeholderTextColor="#A3A3A3"
        className={`flex-1 px-2 py-2 text-[13px] text-neutral-900 ${
          tall ? "min-h-[44px]" : "min-h-[42px]"
        }`}
      />
    </View>
  );

  const filterFields = (
    <View className="gap-3">
      <FilterField label="Entity type">
        <BookingFilterSelect
          compact
          value={draft.entityType}
          onValueChange={(entityType) => onDraftChange({ ...draft, entityType })}
          items={ENTITY_FILTER_OPTIONS}
          placeholder="All Entity Types"
        />
      </FilterField>
      <FilterField label="Booking status">
        <BookingFilterSelect
          compact
          value={draft.status}
          onValueChange={(status) => onDraftChange({ ...draft, status })}
          items={BOOKING_STATUS_OPTIONS}
          placeholder="All Statuses"
        />
      </FilterField>
      <FilterField label="Payment status">
        <BookingFilterSelect
          compact
          value={draft.paymentStatus}
          onValueChange={(paymentStatus) =>
            onDraftChange({ ...draft, paymentStatus })
          }
          items={PAYMENT_STATUS_OPTIONS}
          placeholder="All Payment Statuses"
        />
      </FilterField>
    </View>
  );

  if (isAdmin) {
    const fields = (
      <>
        <FilterField label="Booking ID" className={compact ? "" : "min-w-[180px] flex-1"}>
          {textField(
            draft.bookingId ?? "",
            (bookingId) => onDraftChange({ ...draft, bookingId }),
            "WF-1002",
            compact,
          )}
        </FilterField>
        <FilterField label="Invoice no." className={compact ? "" : "min-w-[200px] flex-1"}>
          {textField(
            draft.invoiceNo ?? "",
            (invoiceNo) => onDraftChange({ ...draft, invoiceNo }),
            "WF/INV/2026/0001",
            compact,
          )}
        </FilterField>
        <FilterField label="Row ID" className={compact ? "" : "min-w-[180px] flex-1"}>
          {textField(
            draft.id ?? "",
            (id) => onDraftChange({ ...draft, id }),
            "bkg_…",
            compact,
          )}
        </FilterField>
      </>
    );

    if (compact) {
      return (
        <View className="gap-3">
          {fields}
          {applyButton}
        </View>
      );
    }

    return (
      <View className="flex-row flex-wrap items-end gap-x-2 gap-y-3">
        {fields}
        <FilterField label="Apply">{applyButton}</FilterField>
      </View>
    );
  }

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
          </View>
        </FilterField>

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
    <View className="flex-row flex-wrap items-end gap-x-2 gap-y-3">
      <FilterField label="Search" className="min-w-[220px] flex-1">
        {searchInput(false)}
      </FilterField>
      <FilterField label="Entity type" className="w-[170px]">
        <BookingFilterSelect
          value={draft.entityType}
          onValueChange={(entityType) => onDraftChange({ ...draft, entityType })}
          items={ENTITY_FILTER_OPTIONS}
          placeholder="All Entity Types"
        />
      </FilterField>
      <FilterField label="Booking status" className="w-[150px]">
        <BookingFilterSelect
          value={draft.status}
          onValueChange={(status) => onDraftChange({ ...draft, status })}
          items={BOOKING_STATUS_OPTIONS}
          placeholder="All Statuses"
        />
      </FilterField>
      <FilterField label="Payment status" className="w-[190px]">
        <BookingFilterSelect
          value={draft.paymentStatus}
          onValueChange={(paymentStatus) =>
            onDraftChange({ ...draft, paymentStatus })
          }
          items={PAYMENT_STATUS_OPTIONS}
          placeholder="All Payment Statuses"
        />
      </FilterField>
      <FilterField label="Apply">{applyButton}</FilterField>
    </View>
  );
}
