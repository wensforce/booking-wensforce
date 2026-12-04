import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { getAdminCars, getDummyCars } from "../../../../../api/car.api";
import AdminProfileEditSheet from "../../../../../components/admin/AdminProfileEditSheet";
import { CAR_TYPE_PATH } from "../../../../../components/home/homeServices";
import RoleLookupError from "../../../../../components/auth/RoleLookupError";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import CompactPopupEnter from "../../../../../components/layout/CompactPopupEnter";
import { useIsAdmin } from "../../../../../hooks/useIsAdmin";
import { getApiErrorMessage } from "../../../../../lib/apiError";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectRoleError,
  selectRoleResolved,
} from "../../../../store/slices/auth.slice";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
    return value[0].trim();
  }
  return "";
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isCreateParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "1" || raw === "true";
}

const BLANK_CAR = {
  id: "",
  name: "",
  car_name: "",
  entity_type: "car",
  brand_name: "",
  car_model: "",
  year_of_manufacture: null,
  seating_capacity: null,
  category: "",
  sub_category: "",
  city: "",
  state: "",
  vendor_name: "",
  vendor_phone: "",
  selling_price: null,
  status: "approved",
};

/**
 * Admin create and edit screen for one car. Saves through the car API.
 *
 * @returns {import("react").ReactElement}
 */
export default function AdminCarScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const isWideLayout = useIsWideAppLayout();
  const isAdmin = useIsAdmin();
  const productId = useProductIdParam();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const roleError = useSelector(selectRoleError);
  const carId = readParam(params.carId);
  const isCreate = isCreateParam(params.create);
  const isDummyCatalog = readParam(params.catalog) === "dummy";
  const productName = readParam(params.productName) || "Car";
  const productSlug = readParam(params.productSlug) || "car-booking";

  const [car, setCar] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const openClientFlow = useCallback(() => {
    router.replace({
      pathname: CAR_TYPE_PATH,
      params: productId ? { productId } : {},
    });
  }, [productId, router]);

  useEffect(() => {
    if (!sessionReady) return;
    if (roleError) return;
    if (!loggedIn || (roleResolved && !isAdmin)) {
      openClientFlow();
    }
  }, [isAdmin, loggedIn, openClientFlow, roleError, roleResolved, sessionReady]);

  const loadCar = useCallback(async () => {
    if (!sessionReady || !loggedIn || !roleResolved || !isAdmin) return;

    if (isCreate && !carId) {
      setCar({ ...BLANK_CAR });
      setLoadError(null);
      setIsLoading(false);
      return;
    }

    if (!carId) {
      setCar(null);
      setLoadError("Missing car id.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const data = isDummyCatalog
        ? await getDummyCars({ id: carId })
        : await getAdminCars({ id: carId });
      const match = data.items.find((row) => row?.id === carId) ?? null;
      setCar(match);
      if (!match) setLoadError("Car not found.");
    } catch (error) {
      setCar(null);
      setLoadError(getApiErrorMessage(error, "Could not load car."));
    } finally {
      setIsLoading(false);
    }
  }, [carId, isAdmin, isCreate, isDummyCatalog, loggedIn, roleResolved, sessionReady]);

  useEffect(() => {
    void loadCar();
  }, [loadCar]);

  let screen;

  if (roleError) {
    screen = <RoleLookupError />;
  } else if (!sessionReady || (loggedIn && !roleResolved) || !isAdmin || isLoading) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  } else if (!car) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Ionicons name="alert-circle-outline" size={40} color="#9CA3AF" />
        <Text className="mt-4 text-center text-base font-semibold text-neutral-900">
          Car unavailable
        </Text>
        {loadError ? (
          <Text className="mt-2 text-center text-sm text-neutral-400">{loadError}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void loadCar()}
          className="mt-4 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
        </Pressable>
      </View>
    );
  } else {
    screen = (
      <View className="flex-1 bg-white">
        <AdminProfileEditSheet
          key={car.id || "new"}
          catalog={isDummyCatalog ? "dummy" : "real"}
          entityType="car"
          profile={car}
          productName={productName}
          productSlug={productSlug}
          onSaved={setCar}
          onProfilePatch={setCar}
        />
      </View>
    );
  }

  if (isWideLayout) return screen;

  return (
    <CompactPopupEnter>
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, minHeight: 0, backgroundColor: "#FFFFFF" }}
      >
        {screen}
      </SafeAreaView>
    </CompactPopupEnter>
  );
}
