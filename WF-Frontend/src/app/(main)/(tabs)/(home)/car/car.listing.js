import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { getCars, getGuestCars } from "../../../../../api/car.api";
import { getClientProfile } from "../../../../../api/client.api";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../../../store/slices/auth.slice";
import CarListingCard from "../../../../../components/car/CarListingCard";
import BodyguardListingCityFilter from "../../../../../components/bodyguard/BodyguardListingCityFilter";
import BodyguardListingSubcategoryNav from "../../../../../components/bodyguard/BodyguardListingSubcategoryNav";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import { HOME_SHELL_BACKGROUND } from "../../../../../components/layout/ScreenContainer";
import ServiceTypePagePopupEnter from "../../../../../components/services/ServiceTypePagePopupEnter";
import { useCategories } from "../../../../../hooks/useCategories";
import { useSubCategory } from "../../../../../hooks/useSubCategory";
import { getApiErrorMessage } from "../../../../../lib/apiError";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";

const WIDE_COLUMNS = 4;

const VIEW_PATH = "/(main)/(tabs)/(home)/car/car.view";
const BOOKING_PATH = "/(main)/(tabs)/(home)/car/car.booking";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Approved car catalog. Scroll list, every car already unlocked.
 *
 * @returns {import("react").ReactElement}
 */
export default function CarListingScreen() {
  const router = useRouter();
  const isWideLayout = useIsWideAppLayout();
  const columns = isWideLayout ? WIDE_COLUMNS : 1;
  const params = useLocalSearchParams();
  const productId = useProductIdParam();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const category = readParam(params.category);
  const subCategory = readParam(params.sub_category);
  const [listingCity, setListingCity] = useState("");
  const [cityReady, setCityReady] = useState(false);
  const routeCategoryId = readParam(params.categoryId);
  const { categories } = useCategories(productId, "car-booking");

  const listingCategoryId = useMemo(() => {
    if (routeCategoryId) return routeCategoryId;
    return categories.find((row) => row.slug === category)?.id ?? null;
  }, [categories, category, routeCategoryId]);
  const { subCategories } = useSubCategory(listingCategoryId);

  const subcategoryTabs = useMemo(
    () =>
      subCategories
        .filter((row) => row.is_active !== false)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((row) => ({
          key: row.slug ?? row.id,
          label:
            typeof row.name === "string" && row.name.trim()
              ? row.name.trim()
              : row.slug ?? row.id,
        })),
    [subCategories],
  );

  useEffect(() => {
    if (subCategory || !subcategoryTabs[0]?.key) return;
    router.setParams({ sub_category: subcategoryTabs[0].key });
  }, [router, subCategory, subcategoryTabs]);

  const categoryName = useMemo(() => {
    const match = categories.find((row) => row.slug === category);
    return typeof match?.name === "string" && match.name.trim()
      ? match.name.trim()
      : "Cars";
  }, [categories, category]);

  const [cars, setCars] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!sessionReady) return undefined;
    if (!loggedIn) {
      setListingCity("");
      setCityReady(true);
      return undefined;
    }
    let cancelled = false;
    setCityReady(false);
    void getClientProfile()
      .then((data) => {
        if (cancelled) return;
        const city = data?.profile?.city;
        setListingCity(typeof city === "string" ? city.trim() : "");
      })
      .catch(() => {
        if (!cancelled) setListingCity("");
      })
      .finally(() => {
        if (!cancelled) setCityReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn, sessionReady]);

  const loadPage = useCallback(
    async (nextPage, replace) => {
      if (!category || !subCategory) {
        setCars([]);
        setIsLoading(false);
        setIsLoadingMore(false);
        return;
      }
      if (!cityReady) return;
      if (replace) setIsLoading(true);
      else setIsLoadingMore(true);
      setLoadError(null);
      try {
        const data = loggedIn
          ? await getCars({
              category,
              sub_category: subCategory,
              ...(listingCity ? { city: listingCity } : {}),
              page: nextPage,
            })
          : await getGuestCars({
              category,
              sub_category: subCategory,
              page: nextPage,
            });
        setCars((current) => (replace ? data.cars : [...current, ...data.cars]));
        setPage(data.page);
        setHasMore(data.hasMore);
      } catch (error) {
        if (replace) setCars([]);
        setLoadError(getApiErrorMessage(error, "Could not load cars."));
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [category, cityReady, listingCity, loggedIn, subCategory],
  );

  const waitingForSubcategory = subcategoryTabs.length > 0 && !subCategory;
  const waitingForCity = !cityReady;

  useFocusEffect(
    useCallback(() => {
      if (waitingForSubcategory || waitingForCity) return;
      void loadPage(1, true);
    }, [loadPage, waitingForCity, waitingForSubcategory]),
  );

  const listData = useMemo(() => {
    if (columns === 1 || cars.length === 0) return cars;
    const remainder = cars.length % columns;
    if (remainder === 0) return cars;
    return [
      ...cars,
      ...Array.from({ length: columns - remainder }, (_, index) => ({
        id: `pad-${index}`,
        pad: true,
      })),
    ];
  }, [cars, columns]);

  const openCar = useCallback(
    (car) => {
      if (!car?.id) return;
      router.push({
        pathname: VIEW_PATH,
        params: {
          carId: car.id,
          category: car.category || category,
          sub_category: car.sub_category || subCategory,
          ...(productId ? { productId } : {}),
        },
      });
    },
    [productId, router],
  );

  const openBooking = useCallback(
    (car) => {
      if (!car?.id) return;
      router.push({
        pathname: BOOKING_PATH,
        params: {
          carId: car.id,
          category: car.category || category,
          sub_category: car.sub_category || subCategory,
          ...(productId ? { productId } : {}),
        },
      });
    },
    [category, productId, router, subCategory],
  );

  const cityFilter = (
    <BodyguardListingCityFilter
      selectedCity={listingCity || null}
      onSelectedCityChange={(city) => setListingCity(city?.trim() || "")}
      subCategory={subCategory}
      category={category}
      product="car"
      noun="cars"
    />
  );

  return (
    <ServiceTypePagePopupEnter>
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, backgroundColor: HOME_SHELL_BACKGROUND }}
      >
        <View className="min-h-0 flex-1 gap-3 pt-3">
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/(main)/(tabs)/home");
              }}
              className="h-9 w-9 items-center justify-center rounded-full active:opacity-80"
            >
              <Ionicons name="chevron-back" size={22} color="#171717" />
            </Pressable>
            <Text className="flex-1 text-xl font-bold text-neutral-900">
              {categoryName}
            </Text>
          </View>

          {subcategoryTabs.length > 0 ? (
            <BodyguardListingSubcategoryNav
              activeKey={subCategory || subcategoryTabs[0]?.key}
              items={subcategoryTabs}
              onSelect={(key) => {
                if (key === subCategory) return;
                router.setParams({ sub_category: key });
              }}
            />
          ) : null}

          {loggedIn && isWideLayout ? cityFilter : null}

          {isLoading || waitingForSubcategory || waitingForCity ? (
            <View className="flex-1 items-center justify-center">
              <BubbleBufferLoader />
            </View>
          ) : loadError ? (
            <View className="flex-1 items-center justify-center gap-3 px-6">
              <Text className="text-center text-sm text-neutral-500">{loadError}</Text>
              <Pressable onPress={() => void loadPage(1, true)}>
                <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              key={columns}
              className="hide-scrollbar"
              style={{ flex: 1 }}
              data={listData}
              numColumns={columns}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
              contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
              ListEmptyComponent={
                <View className="items-center px-6 py-16">
                  <Text className="text-base font-bold text-neutral-900">No cars yet</Text>
                  <Text className="mt-2 text-center text-sm text-neutral-500">
                    {loggedIn
                      ? "Approved cars for this category will show up here."
                      : "Sample cars for this category will show up here."}
                  </Text>
                </View>
              }
              renderItem={({ item }) =>
                item.pad ? (
                  <View style={{ flex: 1 }} />
                ) : (
                  <View style={{ flex: 1 }}>
                    <CarListingCard
                      car={item}
                      variant={isWideLayout ? "tile" : "row"}
                      onView={() => openCar(item)}
                      onBook={() => openBooking(item)}
                    />
                  </View>
                )
              }
              onEndReached={() => {
                if (!hasMore || isLoadingMore) return;
                void loadPage(page + 1, false);
              }}
              onEndReachedThreshold={0.4}
              ListFooterComponent={
                isLoadingMore ? (
                  <View className="items-center py-4">
                    <BubbleBufferLoader />
                  </View>
                ) : null
              }
            />
          )}
          {loggedIn && !isWideLayout ? cityFilter : null}
        </View>
      </SafeAreaView>
    </ServiceTypePagePopupEnter>
  );
}
