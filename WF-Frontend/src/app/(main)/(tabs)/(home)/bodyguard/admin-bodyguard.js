import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { getAdminBodyguards } from "../../../../../api/bodyguard.api";
import { getGuestProfileById } from "../../../../../api/guest.api";
import { BODYGUARD_TYPE_PATH } from "../../../../../components/home/homeServices";
import RoleLookupError from "../../../../../components/auth/RoleLookupError";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import CompactPopupEnter from "../../../../../components/layout/CompactPopupEnter";
import AdminProfileEditSheet from "../../../../../components/admin/AdminProfileEditSheet";
import UnlockedProfileView from "../../../../../components/profile/UnlockedProfileView";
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
 * @param {unknown} profile
 * @returns {string}
 */
function locationLabelFromProfile(profile) {
  const address =
    profile && typeof profile === "object" ? profile.current_address : null;
  if (address && typeof address === "object") {
    const city =
      typeof address.current_city === "string" ? address.current_city.trim() : "";
    const state =
      typeof address.current_state === "string"
        ? address.current_state.trim()
        : "";
    const label = [city, state].filter(Boolean).join(", ");
    if (label) return label;
  }

  const preferred =
    profile && typeof profile === "object"
      ? profile.preferred_job_locations
      : null;
  if (typeof preferred === "string" && preferred.trim()) return preferred.trim();
  if (Array.isArray(preferred)) {
    for (const item of preferred) {
      if (typeof item === "string" && item.trim()) return item.trim();
      if (item && typeof item === "object") {
        const city = item.city ?? item.name ?? item.label;
        if (typeof city === "string" && city.trim()) return city.trim();
      }
    }
  }

  return "Location unavailable";
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isDummyCatalogParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "dummy" || raw === "guest";
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isCreateParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "1" || raw === "true";
}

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

const BLANK_PROFILE = {
  id: "",
  name: "",
  gender: "",
  phone: "",
  email: "",
  experience: "",
  army_regime: "",
  category: "permanent",
  type: "paid",
  status: "idle",
  skills: [],
  selling_price: null,
  price: null,
  locked: true,
  credit: 0,
};

/**
 * Full bodyguard profile for an admin. Skips the client unlock check.
 *
 * @returns {import("react").ReactElement}
 */
export default function AdminBodyguardProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const isWideLayout = useIsWideAppLayout();
  const isAdmin = useIsAdmin();
  const productId = useProductIdParam();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const roleError = useSelector(selectRoleError);
  const bodyguardId =
    typeof params.bodyguardId === "string" ? params.bodyguardId.trim() : "";
  const isDummyCatalog = isDummyCatalogParam(params.catalog);
  const isCreate = isCreateParam(params.create);
  const productName = readParam(params.productName) || "bodyguard";
  const productSlug = readParam(params.productSlug) || "bodyguard";

  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  const openClientFlow = useCallback(() => {
    router.replace({
      pathname: BODYGUARD_TYPE_PATH,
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

  const loadProfile = useCallback(async () => {
    if (!sessionReady || !loggedIn || !roleResolved || !isAdmin) {
      return;
    }

    if (isCreate) {
      setProfile({ ...BLANK_PROFILE });
      setIsEditing(true);
      setLoadError(null);
      setIsLoading(false);
      return;
    }

    if (!bodyguardId) {
      setProfile(null);
      setLoadError("Missing bodyguard id.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      if (isDummyCatalog) {
        const match = await getGuestProfileById(bodyguardId);
        setProfile(match);
        if (!match) {
          setLoadError("Dummy profile not found.");
        }
      } else {
        const data = await getAdminBodyguards({ id: bodyguardId });
        const rows = Array.isArray(data?.bodyguards) ? data.bodyguards : [];
        const match =
          rows.find((row) => row?.id === bodyguardId) ?? rows[0] ?? null;
        setProfile(match);
        if (!match) {
          setLoadError("Bodyguard not found.");
        }
      }
    } catch (error) {
      setProfile(null);
      setLoadError(getApiErrorMessage(error, "Could not load profile."));
    } finally {
      setIsLoading(false);
    }
  }, [bodyguardId, isAdmin, isCreate, isDummyCatalog, loggedIn, roleResolved, sessionReady]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  let screen;

  if (roleError) {
    screen = <RoleLookupError />;
  } else if (!sessionReady || (loggedIn && !roleResolved) || !isAdmin || isLoading) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  } else if (!profile) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Ionicons name="alert-circle-outline" size={40} color="#9CA3AF" />
        <Text className="mt-4 text-center text-base font-semibold text-neutral-900">
          Profile unavailable
        </Text>
        {loadError ? (
          <Text className="mt-2 text-center text-sm text-neutral-400">
            {loadError}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void loadProfile()}
          className="mt-4 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
        </Pressable>
      </View>
    );
  } else {
    const category =
      typeof profile.category === "string" ? profile.category : "";
    screen = (
      <View className="flex-1 bg-white">
        {isEditing ? (
          <AdminProfileEditSheet
            key={profile.id}
            catalog={isDummyCatalog ? "dummy" : "real"}
            profile={profile}
            productName={productName}
            productSlug={productSlug}
            onSaved={(next) => {
              setProfile(next);
              setIsEditing(false);
            }}
            onProfilePatch={setProfile}
          />
        ) : (
          <UnlockedProfileView
            profile={profile}
            locationLabel={locationLabelFromProfile(profile)}
            routeCategory={category}
            disableBooking={isAdmin}
            onEdit={() => setIsEditing(true)}
            showGst={isAdmin}
          />
        )}
      </View>
    );
  }

  if (isWideLayout) {
    return screen;
  }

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
