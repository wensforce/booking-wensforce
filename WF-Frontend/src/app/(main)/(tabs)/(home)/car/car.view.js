import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { getCar, getGuestCars } from "../../../../../api/car.api";
import LoginRequiredSheet from "../../../../../components/auth/LoginRequiredSheet";
import CarProfileView from "../../../../../components/car/CarProfileView";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import CompactPopupEnter from "../../../../../components/layout/CompactPopupEnter";
import { useIsAdmin } from "../../../../../hooks/useIsAdmin";
import { getApiErrorMessage } from "../../../../../lib/apiError";
import { restoreAuthSession } from "../../../../../lib/restoreAuthSession";
import Toast from "../../../../../lib/toast";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import {
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
} from "../../../../store/slices/auth.slice";
import {
  fetchWishlist,
  removeFromWishlist,
  selectWishlistItems,
  selectWishlistMutating,
} from "../../../../store/slices/wishlist.slice";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Full car page, framed like the unlocked profile screen.
 *
 * @returns {import("react").ReactElement}
 */
const BOOKING_PATH = "/(main)/(tabs)/(home)/car/car.booking";
const ADMIN_CAR_PATH = "/(main)/(tabs)/(home)/car/admin-car";

export default function CarViewScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const params = useLocalSearchParams();
  const isWideLayout = useIsWideAppLayout();
  const loggedIn = useSelector(selectIsLoggedIn);
  const isAdmin = useIsAdmin();
  const wishlistItems = useSelector(selectWishlistItems);
  const wishlistMutating = useSelector(selectWishlistMutating);
  const carId = readParam(params.carId);
  const category = readParam(params.category);
  const subCategory = readParam(params.sub_category);
  const productId = readParam(params.productId);
  const catalog = readParam(params.catalog);
  const productSlug = readParam(params.productSlug);
  const productName = readParam(params.productName);
  const [car, setCar] = useState(null);
  const [relatedCars, setRelatedCars] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(carId));
  const [loadError, setLoadError] = useState(null);
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);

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

  useEffect(() => {
    if (!car?.id) {
      setRelatedCars([]);
      return undefined;
    }

    const categoryName = car.category || category;
    const subName = car.sub_category || subCategory;
    if (!categoryName || !subName) {
      setRelatedCars([]);
      return undefined;
    }

    let cancelled = false;
    void (async () => {
      /** @type {import("../../../../../api/car.api").CarListing[]} */
      const collected = [];
      let page = 1;
      let hasMore = true;
      while (hasMore && page <= 8) {
        const data = await getGuestCars({
          category: categoryName,
          sub_category: subName,
          page,
        });
        collected.push(...data.cars);
        hasMore = data.hasMore;
        page += 1;
      }
      if (!cancelled) {
        setRelatedCars(collected.filter((item) => item.id !== car.id));
      }
    })().catch(() => {
      if (!cancelled) setRelatedCars([]);
    });

    return () => {
      cancelled = true;
    };
  }, [car, category, subCategory]);

  const openRelated = useCallback(
    (item) => {
      if (!item?.id) return;
      router.push({
        pathname: "/(main)/(tabs)/(home)/car/car.view",
        params: {
          carId: item.id,
          category: item.category || category,
          sub_category: item.sub_category || subCategory,
          ...(productId ? { productId } : {}),
          ...(productSlug ? { productSlug } : {}),
          ...(productName ? { productName } : {}),
        },
      });
    },
    [category, productId, productName, productSlug, router, subCategory],
  );

  const openRelatedBooking = useCallback(
    (item) => {
      if (!item?.id) return;
      router.push({
        pathname: BOOKING_PATH,
        params: {
          carId: item.id,
          category: item.category || category,
          sub_category: item.sub_category || subCategory,
          ...(productId ? { productId } : {}),
        },
      });
    },
    [category, productId, router, subCategory],
  );

  const wishlistLine = car
    ? wishlistItems.find((item) => item.product_type === "car" && item.product_id === car.id)
    : null;

  const openBooking = useCallback(() => {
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
  }, [car, category, productId, router, subCategory]);

  const openEditor = useCallback(() => {
    if (!car?.id) return;
    router.push({
      pathname: ADMIN_CAR_PATH,
      params: {
        carId: car.id,
        catalog: catalog === "dummy" ? "dummy" : "real",
        ...(productId ? { productId } : {}),
        ...(productSlug ? { productSlug } : {}),
        ...(productName ? { productName } : {}),
      },
    });
  }, [car, catalog, productId, productName, productSlug, router]);

  const clientId = useSelector(selectClientId);

  useEffect(() => {
    if (!loggedIn || !clientId) return;
    void dispatch(fetchWishlist());
  }, [clientId, dispatch, loggedIn]);

  const handleWishlist = useCallback(async () => {
    if (!car?.id || wishlistMutating) return;
    if (!loggedIn) {
      const restored = await restoreAuthSession();
      if (!restored) {
        setLoginSheetVisible(true);
        return;
      }
    }
    if (!wishlistLine) {
      openBooking();
      return;
    }
    try {
      await dispatch(removeFromWishlist({ itemId: wishlistLine.id })).unwrap();
      Toast.show({ type: "success", text1: "Removed from wishlist" });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not remove from wishlist",
        text2: typeof error === "string" ? error : getApiErrorMessage(error, "Please try again."),
      });
    }
  }, [car?.id, dispatch, loggedIn, openBooking, wishlistLine, wishlistMutating]);

  let screen;
  if (isLoading) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  } else if (!car) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Ionicons name="alert-circle-outline" size={40} color="#9CA3AF" />
        <Text className="mt-4 text-center text-base font-semibold text-foreground">
          Car unavailable
        </Text>
        {loadError ? (
          <Text className="mt-2 text-center text-sm text-muted">{loadError}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void load()}
          className="mt-4 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-primary">Try again</Text>
        </Pressable>
      </View>
    );
  } else {
    screen = (
      <View className="min-h-0 min-w-0 w-full flex-1 bg-white">
        <CarProfileView
          car={car}
          onBook={isAdmin ? openEditor : openBooking}
          bookLabel={isAdmin ? "Edit" : "Book Now"}
          onAddToWishlist={() => void handleWishlist()}
          inWishlist={Boolean(wishlistLine)}
          wishlistBusy={wishlistMutating}
          relatedCars={relatedCars}
          onOpenRelated={openRelated}
          onBookRelated={openRelatedBooking}
          showGst={isAdmin}
        />
      </View>
    );
  }

  const loginSheet = (
    <LoginRequiredSheet
      visible={loginSheetVisible}
      onClose={() => setLoginSheetVisible(false)}
    />
  );

  if (isWideLayout) {
    return (
      <View className="min-h-0 min-w-0 w-full flex-1">
        {screen}
        {loginSheet}
      </View>
    );
  }

  return (
    <CompactPopupEnter>
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, minHeight: 0, backgroundColor: "#FFFFFF" }}
      >
        {screen}
        {loginSheet}
      </SafeAreaView>
    </CompactPopupEnter>
  );
}
