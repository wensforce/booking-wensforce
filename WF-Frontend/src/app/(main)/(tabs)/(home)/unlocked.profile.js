import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter, useSegments } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BubbleBufferLoader from "../../../../components/layout/BubbleBufferLoader";
import CompactPopupEnter from "../../../../components/layout/CompactPopupEnter";
import ScreenContainer, {
  HOME_SHELL_BACKGROUND,
} from "../../../../components/layout/ScreenContainer";
import { useIsWideAppLayout } from "../../../../lib/useIsWideAppLayout";
import { useDispatch, useSelector } from "react-redux";
import { getAdminBodyguards } from "../../../../api/bodyguard.api";
import { getGuestProfileById } from "../../../../api/guest.api";
import { getUnlockedProfile, getUnlockStatus } from "../../../../api/profile.api";
import AdminProfileEditSheet from "../../../../components/admin/AdminProfileEditSheet";
import LoginRequiredPrompt from "../../../../components/auth/LoginRequiredPrompt";
import AddToWishlistSheet from "../../../../components/wishlist/AddToWishlistSheet";
import UnlockedProfileView from "../../../../components/profile/UnlockedProfileView";
import { useIsAdmin } from "../../../../hooks/useIsAdmin";
import { getApiErrorMessage } from "../../../../lib/apiError";
import { resolveBookingCategory } from "../../../../lib/bookingCategory";
import { useProductIdParam } from "../../../../lib/useProductIdParam";
import { getGuestDefaultProfile } from "../../../../lib/guestDefaultProfiles";
import { BODYGUARD_TYPE_LABELS } from "../../../../lib/bodyguardTypeLabel";
import Toast from "../../../../lib/toast";
import {
  addToWishlist,
  removeFromWishlist,
  selectWishlistItems,
  selectWishlistMutating,
} from "../../../store/slices/wishlist.slice";
import { selectChildren, selectProducts } from "../../../store/slices/catalog.slice";
import {
  getSupportWhatsAppNumber,
  sendWhatsAppMessage,
} from "../../../../utils/whatsapp";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../../store/slices/auth.slice";
const VALUE_LABELS = {
  ...BODYGUARD_TYPE_LABELS,
  permanent: "Permanent",
  event: "Event",
  armed: "Armed",
  unarmed: "Unarmed",
  idle: "Available",
  occupied: "Occupied",
};

/**
 * @param {unknown} value
 * @returns {string}
 */
function textValue(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value.trim();
}

/**
 * @param {string} label
 * @param {unknown} value
 * @returns {string|null}
 */
function detailLine(label, value) {
  const text = textValue(value);
  if (!text) return null;
  return `${label}: ${text}`;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function labeled(value) {
  const text = textValue(value);
  if (!text) return "";
  return VALUE_LABELS[text] ?? text;
}

/**
 * @param {import("../../../../api/profile.api").UnlockedProfile} profile
 * @param {string} locationLabel
 * @param {string} routeCategory
 * @returns {string}
 */
function buildAssistanceMessage(profile, locationLabel, routeCategory) {
  const category = routeCategory || textValue(profile.category);
  const skills = Array.isArray(profile.skills)
    ? profile.skills.filter((skill) => typeof skill === "string" && skill.trim()).join(", ")
    : "";
  const price = profile.price ?? profile.selling_price;
  const rate =
    typeof price === "number" && Number.isFinite(price)
      ? `₹${price.toLocaleString("en-IN")}${category === "event" ? " / 8 hrs" : " / month"}`
      : "";

  return [
    "Need assistance",
    "",
    "I need help with this bodyguard profile.",
    "",
    detailLine("Name", profile.codename),
    detailLine("Profile ID", profile.id),
    detailLine("Gender", profile.gender),
    detailLine("Category", labeled(category)),
    detailLine("Type", labeled(profile.type)),
    detailLine("Sub-category", labeled(profile.sub_category)),
    detailLine("Location", locationLabel),
    detailLine("Experience", profile.experience),
    detailLine("Background", profile.army_regime),
    detailLine("Skills", skills),
    detailLine("Status", labeled(profile.status)),
    detailLine("Rate", rate),
  ]
    .filter((line) => line !== null)
    .join("\n");
}

const WISHLIST_PATH = "/(main)/(tabs)/wishlist";
const LISTING_PATH = "/(main)/(tabs)/(home)/bodyguard/bodyguard.listing";

/**
 * Catalog slugs carry the listing key, e.g. "permanent-bodyguard" or "unarmed".
 * "unarmed" contains "armed", so it has to be told apart explicitly.
 *
 * @param {string|undefined} slug
 * @param {string} key
 * @returns {boolean}
 */
function slugMatchesKey(slug, key) {
  const value = String(slug ?? "").toLowerCase();
  if (key === "armed") return value.includes("armed") && !value.includes("unarmed");
  return value.includes(key);
}

/**
 * @param {unknown} value
 * @returns {"real"|"dummy"}
 */
function catalogFromParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "dummy" || raw === "guest" ? "dummy" : "real";
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function readRouteText(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Unlocked service profile (bodyguard, security guard, etc.) — home stack only.
 *
 * @returns {import("react").ReactElement}
 */
export default function UnlockedProfileScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const params = useLocalSearchParams();
  const productId = useProductIdParam();
  const isWideLayout = useIsWideAppLayout();
  const segments = useSegments();
  const fromProfileTab = segments.includes("(profile)");
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const isAdmin = useIsAdmin();
  const catalog = catalogFromParam(params.catalog);
  const productName = readRouteText(params.productName) || "bodyguard";
  const productSlug = readRouteText(params.productSlug) || "bodyguard";

  const profileId =
    (typeof params.profileId === "string" ? params.profileId.trim() : "") ||
    (typeof params.bodyguardId === "string" ? params.bodyguardId.trim() : "");

  const locationLabel =
    typeof params.locationLabel === "string" && params.locationLabel.trim()
      ? params.locationLabel.trim()
      : "Location unavailable";

  const routeCategoryRaw = params.category;
  const routeCategory =
    typeof routeCategoryRaw === "string"
      ? routeCategoryRaw.trim()
      : Array.isArray(routeCategoryRaw) && typeof routeCategoryRaw[0] === "string"
        ? routeCategoryRaw[0].trim()
        : "";

  /** @type {[import("../../../../api/profile.api").UnlockedProfile|null, import("react").Dispatch<import("react").SetStateAction<import("../../../../api/profile.api").UnlockedProfile|null>>]} */
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(profileId));
  const [wishlistSheetVisible, setWishlistSheetVisible] = useState(false);
  const [isAddingToWishlist, setIsAddingToWishlist] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const wishlistCategoryKey = resolveBookingCategory(routeCategory);
  const catalogProducts = useSelector(selectProducts);
  const bodyguardProduct = catalogProducts.find(
    (row) => row.slug === "bodyguard" && row.is_active !== false,
  );
  const catalogCategories = useSelector((state) =>
    selectChildren(state, bodyguardProduct?.id ?? null),
  );
  const wishlistCategory = catalogCategories.find(
    (row) => row.is_active !== false && slugMatchesKey(row.slug, wishlistCategoryKey),
  );
  const catalogSubCategories = useSelector((state) =>
    selectChildren(state, wishlistCategory?.id ?? null),
  );

  const openedFrom = Array.isArray(params.from) ? params.from[0] : params.from;
  const openedFromWishlist = openedFrom === "wishlist";

  // Back: previous screen if there is one. After a refresh / deep link there is no
  // history, so fall back to the wishlist (if opened from it) or the listing page.
  const handleBack = useCallback(() => {
    if (openedFromWishlist) {
      // Clear the home stack first, otherwise the Home tab keeps this profile open
      // underneath after we switch to the wishlist tab.
      if (router.canDismiss?.()) router.dismissAll();
      router.navigate(WISHLIST_PATH);
      return;
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }

    const subCategoryRaw = params.sub_category ?? profile?.sub_category;
    const subCategoryValue = Array.isArray(subCategoryRaw)
      ? subCategoryRaw[0]
      : subCategoryRaw;
    const subCategory =
      subCategoryValue === "armed" || subCategoryValue === "unarmed"
        ? subCategoryValue
        : "";

    router.replace({
      pathname: LISTING_PATH,
      params: {
        category: wishlistCategoryKey,
        ...(productId ? { productId } : {}),
        ...(subCategory ? { sub_category: subCategory } : {}),
      },
    });
  }, [
    openedFromWishlist,
    params.sub_category,
    productId,
    profile?.sub_category,
    router,
    wishlistCategoryKey,
  ]);

  // Android hardware / gesture back: same behaviour as the on-screen back arrow.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (wishlistSheetVisible) {
          setWishlistSheetVisible(false); // close the sheet first
          return true;
        }
        handleBack();
        return true; // we handled it, don't pop the stack
      });
      return () => subscription.remove();
    }, [handleBack, wishlistSheetVisible]),
  );

  const loadProfile = useCallback(async () => {
    if (!profileId) {
      setProfile(null);
      setRequiresLogin(false);
      setLoadError("Missing profile id.");
      setIsLoading(false);
      return;
    }

    if (!sessionReady) {
      setIsLoading(true);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setRequiresLogin(false);

    try {
      if (loggedIn && isAdmin) {
        if (catalog === "dummy") {
          const match = await getGuestProfileById(profileId);
          setProfile(match);
          if (!match) setLoadError("Dummy profile not found.");
        } else {
          const data = await getAdminBodyguards({ id: profileId });
          const rows = Array.isArray(data?.bodyguards) ? data.bodyguards : [];
          const match = rows.find((row) => row?.id === profileId) ?? rows[0] ?? null;
          setProfile(match);
          if (!match) setLoadError("Profile not found.");
        }
        return;
      }

      if (loggedIn) {
        // Verify the unlock server-side first so a pasted URL can't open a
        // free / paid profile this client hasn't unlocked.
        const status = await getUnlockStatus(profileId);
        if (!status.unlocked) {
          setProfile(null);
          setLoadError("You've not unlocked this profile yet.");
          return;
        }

        const data = await getUnlockedProfile(profileId);
        setProfile(data.profile ?? null);
        if (!data.profile) {
          setLoadError("Profile not found.");
        }
        return;
      }

      // Logged-out visitors never receive real profile data — only the dummy
      // preview profile, whatever id is in the URL.
      setProfile(getGuestDefaultProfile({ id: profileId, category: routeCategory }));
    } catch (error) {
      setProfile(null);
      setLoadError(getApiErrorMessage(error, "Could not load profile."));
    } finally {
      setIsLoading(false);
    }
  }, [catalog, isAdmin, loggedIn, profileId, routeCategory, sessionReady]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    setIsEditing(false);
  }, [catalog, profileId]);

  const wishlistItems = useSelector(selectWishlistItems);
  const wishlistMutating = useSelector(selectWishlistMutating);
  const wishlistLine = profile
    ? wishlistItems.find((row) => row.options?.bodyguard_id === profile.id)
    : undefined;

  const handleRemoveFromWishlist = async () => {
    if (!wishlistLine || wishlistMutating) return;

    try {
      await dispatch(removeFromWishlist({ itemId: wishlistLine.id })).unwrap();
      Toast.show({ type: "success", text1: "Removed from wishlist" });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not remove from wishlist",
        text2: typeof error === "string" ? error : "Please try again.",
      });
    }
  };

  const handleNeedAssistance = async () => {
    if (!profile) return;

    try {
      const message = buildAssistanceMessage(profile, locationLabel, routeCategory);
      await sendWhatsAppMessage(getSupportWhatsAppNumber(), message);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not open WhatsApp",
        text2:
          error instanceof Error && error.message
            ? error.message
            : "Set EXPO_PUBLIC_WHATSAPP_NUMBER and try again.",
      });
    }
  };

  const handleAddToWishlist = async (details) => {
    if (!profile || isAddingToWishlist) return;

    if (!bodyguardProduct) {
      Toast.show({
        type: "error",
        text1: "Could not add to wishlist",
        text2: "Services are still loading. Try again in a moment.",
      });
      return;
    }

    const subCategoryKey =
      profile.sub_category === "armed" || profile.sub_category === "unarmed"
        ? profile.sub_category
        : null;
    const wishlistSubCategory = subCategoryKey
      ? catalogSubCategories.find(
          (row) => row.is_active !== false && slugMatchesKey(row.slug, subCategoryKey),
        )
      : undefined;
    const name = profile.codename;

    if (wishlistLine) {
      Toast.show({
        type: "info",
        text1: "Already in your wishlist",
      });
      setWishlistSheetVisible(false);
      return;
    }

    setIsAddingToWishlist(true);
    try {
      // Writes the item, then re-reads the wishlist from the backend into Redux.
      await dispatch(addToWishlist({
        product_id: bodyguardProduct.id,
        ...(wishlistCategory ? { category_id: wishlistCategory.id } : {}),
        ...(wishlistCategory && wishlistSubCategory
          ? { sub_category_id: wishlistSubCategory.id }
          : {}),
        ...(profile.type ? { type: profile.type } : {}),
        ...(details.package.price !== null
          ? { unit_price: details.package.price }
          : {}),
        ...(details.hours ? { hours: details.hours } : {}),
        booking_start: details.bookingStart,
        booking_end: details.bookingEnd,
        location: details.location,
        ...(details.notes ? { notes: details.notes } : {}),
        options: {
          bodyguard_id: profile.id,
          ...(name ? { bodyguard_name: name } : {}),
          package: details.package.id,
          package_label: details.package.label,
          category: wishlistCategoryKey,
        },
      })).unwrap();

      setWishlistSheetVisible(false);
      Toast.show({ type: "success", text1: "Added to wishlist" });
      router.push(WISHLIST_PATH);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not add to wishlist",
        text2: typeof error === "string" ? error : getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsAddingToWishlist(false);
    }
  };

  let screen;

  if (isLoading) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  } else if (requiresLogin) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <LoginRequiredPrompt
          title="Sign in to view"
          message="Sign in to view this profile. Further unlocks need an account."
          actionLabel="Sign in"
        />
      </View>
    );
  } else if (!profile) {
    screen = (
      <View className="flex-1 items-center justify-center bg-white">
        <Ionicons name="alert-circle-outline" size={40} color="#9CA3AF" />
        <Text className="mt-4 text-center text-base font-semibold text-foreground">
          Profile unavailable
        </Text>
        {loadError ? (
          <Text className="mt-2 text-center text-sm text-muted">{loadError}</Text>
        ) : null}
        {profileId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadProfile()}
            className="mt-4 active:opacity-80"
          >
            <Text className="text-sm font-semibold text-primary">Try again</Text>
          </Pressable>
        ) : null}
      </View>
    );
  } else {
    screen = (
      <View className="min-h-0 min-w-0 w-full flex-1 bg-white">
        {isAdmin && isEditing ? (
          <AdminProfileEditSheet
            key={profile.id}
            catalog={catalog}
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
            locationLabel={locationLabel}
            routeCategory={routeCategory}
            disableBooking={isAdmin}
            onNeedAssistance={
              loggedIn && !isAdmin ? () => void handleNeedAssistance() : null
            }
            onAddToWishlist={loggedIn && !isAdmin ? () => setWishlistSheetVisible(true) : null}
            inWishlist={Boolean(wishlistLine)}
            wishlistBusy={wishlistMutating}
            onRemoveFromWishlist={() => void handleRemoveFromWishlist()}
            onEdit={isAdmin ? () => setIsEditing(true) : null}
            showGst={isAdmin}
            onBack={handleBack}
          />
        )}
        {loggedIn && !isAdmin ? (
          <AddToWishlistSheet
            visible={wishlistSheetVisible}
            onClose={() => setWishlistSheetVisible(false)}
            name={profile.codename}
            category={wishlistCategoryKey}
            basePrice={typeof profile.price === "number" ? profile.price : null}
            defaultLocation={locationLabel === "Location unavailable" ? "" : locationLabel}
            isSubmitting={isAddingToWishlist}
            onSubmit={(details) => void handleAddToWishlist(details)}
          />
        ) : null}
      </View>
    );
  }

  const framed = isWideLayout ? (
    <View className="min-h-0 min-w-0 w-full flex-1">{screen}</View>
  ) : (
    <CompactPopupEnter>
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, minHeight: 0, backgroundColor: "#FFFFFF" }}
      >
        {screen}
      </SafeAreaView>
    </CompactPopupEnter>
  );

  // Profile-tab stack has no Home ScreenContainer, so match the account page column.
  if (fromProfileTab) {
    return (
      <ScreenContainer
        fullWidth={isWideLayout}
        compactPage={!isWideLayout}
        shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : "#FFFFFF"}
        className="pb-3 pt-3"
      >
        {framed}
      </ScreenContainer>
    );
  }

  return framed;
}