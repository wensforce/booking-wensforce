import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import {
  bodyguardPhotoKey,
  getBlurredBodyguardPhotoUrl,
  getUnblurredBodyguardPhotoUrl,
} from "../../api/s3.api";
import { CARD_SHADOW } from "../../lib/bookingDisplay";
import BookingsPagination from "../bookings/BookingsPagination";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import AdminFilters from "./AdminFilters";


/**
 * @param {object} props
 * @param {object} props.entity
 * @param {() => void} props.onPress
 * @param {() => void} [props.onEdit]
 * @param {boolean} [props.bordered=true]
 * @param {boolean} [props.showVendorCity=false]
 * @returns {import("react").ReactElement}
 */
function EntityRow({ entity, onPress, onEdit, bordered = true, showVendorCity = false }) {
  const [photo, setPhoto] = useState(null);
  const name =
    (typeof entity?.codename === "string" && entity.codename.trim()) ||
    (typeof entity?.name === "string" && entity.name.trim()) ||
    "Listing";
  const vendor =
    typeof entity?.vendor_name === "string" ? entity.vendor_name.trim() : "";
  const city = typeof entity?.city === "string" ? entity.city.trim() : "";
  const vendorCity = showVendorCity ? [vendor, city].filter(Boolean).join(" · ") : "";

  useEffect(() => {
    let cancelled = false;
    const rawPhoto =
      typeof entity?.photo_url === "string" ? entity.photo_url.trim() : "";

    async function loadPhoto() {
      try {
        if (/^https?:\/\//i.test(rawPhoto)) {
          if (!cancelled) setPhoto(rawPhoto);
          return;
        }
        const unblurredKey = bodyguardPhotoKey(rawPhoto);
        const blurredKey = bodyguardPhotoKey(entity?.photo_blurred_key);
        const url = unblurredKey
          ? await getUnblurredBodyguardPhotoUrl(unblurredKey)
          : await getBlurredBodyguardPhotoUrl(blurredKey);
        if (!cancelled) setPhoto(url);
      } catch {
        if (!cancelled) setPhoto(null);
      }
    }

    void loadPhoto();
    return () => {
      cancelled = true;
    };
  }, [entity?.photo_blurred_key, entity?.photo_url]);

  return (
    <View
      className={`flex-row items-center gap-2 bg-white px-3 py-2.5 ${
        bordered ? "rounded-2xl border border-neutral-200" : ""
      }`}
    >
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-80"
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: 44, height: 44, borderRadius: 22 }}
          contentFit="cover"
        />
      ) : (
        <View className="h-11 w-11 items-center justify-center rounded-full bg-neutral-100">
          <Ionicons name="person" size={18} color="#171717" />
        </View>
      )}
      <View className="min-w-0 flex-1">
        <Text
          className="text-sm font-semibold text-neutral-900"
          numberOfLines={1}
        >
          {name}
        </Text>
        {vendorCity ? (
          <Text className="mt-0.5 text-xs text-neutral-900/40" numberOfLines={1}>
            {vendorCity}
          </Text>
        ) : null}
      </View>
    </Pressable>
      {onEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${name}`}
          onPress={onEdit}
          className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100 active:opacity-80"
        >
          <Ionicons name="create-outline" size={16} color="#171717" />
        </Pressable>
      ) : (
        <Ionicons name="chevron-forward" size={16} color="#A3A3A3" />
      )}
    </View>
  );
}

/**
 * Admin directory for any entity — bookings-page chrome, name and photo.
 *
 * @param {object} props
 * @param {boolean} props.compact
 * @param {boolean} props.isLoading
 * @param {string|null} props.loadError
 * @param {() => void} props.onRetry
 * @param {string} props.query
 * @param {(value: string) => void} props.onQueryChange
 * @param {() => void} props.onSubmitSearch
 * @param {boolean} [props.filtersEnabled=false]
 * @param {{ city: string, type: string, category: string, subCategory: string, vendor?: string }} [props.draftFilters]
 * @param {(next: object) => void} [props.onDraftFiltersChange]
 * @param {() => void} [props.onApplyFilters]
 * @param {{ cities: string[], types: string[], categories: string[], sub_categories: string[], vendors?: string[] }} [props.filterOptions]
 * @param {boolean} [props.filterOptionsLoading]
 * @param {string|null} [props.filterOptionsError]
 * @param {() => void} [props.onRetryFilterOptions]
 * @param {string} props.title
 * @param {string} props.noun
 * @param {object[]} props.items
 * @param {boolean} props.hasQuery
 * @param {(item: object) => void} props.onSelect
 * @param {(item: object) => void} [props.onEditItem]
 * @param {() => void} props.onBack
 * @param {number} props.page
 * @param {number} props.pageCount
 * @param {number} props.total
 * @param {number} props.pageSize
 * @param {(page: number) => void} props.onPageChange
 * @param {() => void} [props.onAddProfile]
 * @param {() => void} [props.onAddCar]
 * @param {"bodyguard"|"car"|string} [props.entityType="bodyguard"]
 * @param {"real"|"dummy"} [props.catalog="real"]
 * @param {boolean} [props.showType=true]
 * @returns {import("react").ReactElement}
 */
export default function AdminEntityListingLayout({
  compact,
  isLoading,
  loadError,
  onRetry,
  title,
  noun,
  query,
  onQueryChange,
  onSubmitSearch,
  filtersEnabled = false,
  draftFilters,
  onDraftFiltersChange,
  onApplyFilters,
  filterOptions,
  filterOptionsLoading = false,
  filterOptionsError = null,
  showType = true,
  onRetryFilterOptions,
  items,
  hasQuery,
  onSelect,
  onEditItem,
  onBack,
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  onAddProfile,
  onAddCar,
  entityType = "bodyguard",
  catalog = "real",
}) {
  const cardRadius = compact ? "rounded-[22px]" : "rounded-[28px]";
  const empty = !isLoading && !loadError && items.length === 0 && !hasQuery;
  const noMatches = !isLoading && !loadError && items.length === 0 && hasQuery;

  return (
    <View className="min-h-0 min-w-0 w-full flex-1">
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName={compact ? "gap-5 pb-10" : "gap-6 pb-12"}
      >
        <View className={compact ? "gap-1" : "gap-1.5"}>
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              className="h-9 w-9 items-center justify-center rounded-full active:opacity-80"
            >
              <Ionicons name="chevron-back" size={22} color="#171717" />
            </Pressable>
            <Text
              className={`font-bold text-neutral-900 ${compact ? "text-xl" : "text-2xl"}`}
            >
              {title}
            </Text>
          </View>
          <Text className="text-sm text-neutral-400">
            {filtersEnabled
              ? entityType === "car"
                ? "Search by name, codename, or id, or filter by city, vendor, category, and sub-category."
                : showType
                  ? "Search by name, codename, or id, or filter by city, type, category, and sub-category."
                  : "Search by name, codename, or id, or filter by city, category, and sub-category."
              : "Search by name, codename, or id, then open a listing."}
          </Text>
        </View>

        {filtersEnabled && draftFilters && onDraftFiltersChange && onApplyFilters ? (
          <AdminFilters
            entityType={entityType}
            catalog={catalog}
            compact={compact}
            query={query}
            onQueryChange={onQueryChange}
            onSubmitSearch={onSubmitSearch}
            draft={draftFilters}
            onDraftChange={onDraftFiltersChange}
            onApply={onApplyFilters}
            options={
              filterOptions ?? {
                cities: [],
                types: [],
                categories: [],
                sub_categories: [],
                vendors: [],
              }
            }
            optionsLoading={filterOptionsLoading}
            optionsError={filterOptionsError}
            onRetryOptions={onRetryFilterOptions}
            onAddProfile={onAddProfile}
            onAddCar={onAddCar}
            showType={showType}
          />
        ) : (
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
                compact ? "min-h-[44px]" : "min-h-[42px]"
              }`}
            />
          </View>
        )}

        {isLoading ? (
          <View
            className={`items-center bg-white py-16 ${cardRadius}`}
            style={CARD_SHADOW}
          >
            <BubbleBufferLoader />
            <Text className="mt-3 text-sm text-neutral-400">
              Loading {noun}…
            </Text>
          </View>
        ) : null}

        {loadError ? (
          <View
            className={`items-center bg-white px-6 py-10 ${cardRadius}`}
            style={CARD_SHADOW}
          >
            <Text className="text-center text-sm text-neutral-500">
              {loadError}
            </Text>
            <Pressable
              onPress={onRetry}
              className="mt-4 self-center active:opacity-80"
            >
              <Text className="text-sm font-semibold text-neutral-900">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : null}

        {empty ? (
          <View
            className={`items-center bg-white px-6 py-12 ${cardRadius}`}
            style={CARD_SHADOW}
          >
            <View className="h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
              <Ionicons name="people-outline" size={28} color="#171717" />
            </View>
            <Text className="mt-4 text-base font-bold text-neutral-900">
              No {noun} yet
            </Text>
            <Text className="mt-2 text-center text-sm text-neutral-400">
              Listings will show up here once they are added.
            </Text>
          </View>
        ) : null}

        {noMatches ? (
          <View
            className={`items-center bg-white px-6 py-10 ${cardRadius}`}
            style={CARD_SHADOW}
          >
            <Text className="text-sm text-neutral-400">
              No {noun} match these filters.
            </Text>
          </View>
        ) : null}

        {!isLoading && !loadError && items.length > 0 ? (
          compact ? (
            <View className="gap-2.5">
              {items.map((item) => (
                <EntityRow
                  key={item.id}
                  entity={item}
                  showVendorCity={entityType === "car"}
                  onPress={() => onSelect(item)}
                  onEdit={onEditItem ? () => onEditItem(item) : undefined}
                />
              ))}
            </View>
          ) : (
            <View
              className="overflow-hidden rounded-[28px] bg-white"
              style={CARD_SHADOW}
            >
              {items.map((item, index) => (
                <View
                  key={item.id}
                  className={
                    index > 0 ? "border-t border-neutral-100 px-3 py-1" : "px-3 py-1"
                  }
                >
                  <EntityRow
                    entity={item}
                    bordered={false}
                    showVendorCity={entityType === "car"}
                    onPress={() => onSelect(item)}
                    onEdit={onEditItem ? () => onEditItem(item) : undefined}
                  />
                </View>
              ))}
            </View>
          )
        ) : null}

        {!isLoading && !loadError ? (
          <BookingsPagination
            compact={compact}
            page={page}
            pageCount={pageCount}
            total={total}
            pageSize={pageSize}
            onPageChange={onPageChange}
            noun={noun}
          />
        ) : null}
      </KeyboardAwareScrollView>
    </View>
  );
}
