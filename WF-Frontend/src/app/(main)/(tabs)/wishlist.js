import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useBookingAdvanceRate } from "../../../hooks/useBookingAdvanceRate";
import { useIsAdmin } from "../../../hooks/useIsAdmin";
import { getUnlockedProfile, getUnlockedProfiles } from "../../../api/profile.api";
import { getUnblurredBodyguardPhotoUrl } from "../../../api/s3.api";
import CashfreeCheckoutModal from "../../../components/booking/CashfreeCheckoutModal";
import WishlistLayout from "../../../components/wishlist/WishlistLayout";
import ScreenContainer from "../../../components/layout/ScreenContainer";
import { shouldOpenWebCashfreeCheckout } from "../../../lib/openCashfreeCheckout";
import Toast from "../../../lib/toast";
import {
  wishlistBodyguardId,
  wishlistItemCategory,
} from "../../../lib/wishlistDisplay";
import {
  useCompactTabBarHeight,
  useIsWideAppLayout,
} from "../../../lib/useIsWideAppLayout";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
  selectRoleResolved,
} from "../../store/slices/auth.slice";
import {
  checkoutWishlistAll,
  fetchWishlist,
  removeFromWishlist,
  selectWishlistBusyItemId,
  selectWishlistError,
  selectWishlistItems,
  selectWishlistMutating,
  selectWishlistStatus,
} from "../../store/slices/wishlist.slice";

const PAYMENT_RETURN_PATH = "/(main)/payments/return";
const PROFILE_PATH = "/(main)/(tabs)/(home)/unlocked.profile";

/**
 * Reports a rejected thunk (payload is the message string).
 *
 * @param {{ meta?: { requestStatus?: string }, payload?: unknown }} result
 * @param {string} title
 */
function toastIfRejected(result, title) {
  if (result?.meta?.requestStatus !== "rejected") return;
  Toast.show({
    type: "error",
    text1: title,
    text2: typeof result.payload === "string" ? result.payload : "Please try again.",
  });
}

/**
 * Client wishlist. Opening this tab always loads lines from the API into Redux.
 * Home loads the same list once so the header count is right. Writes clear the
 * store, hit the backend, then store the fresh list.
 *
 * @returns {import("react").ReactElement}
 */
export default function WishlistScreen() {
  const dispatch = useDispatch();
  const router = useRouter();
  const isWideLayout = useIsWideAppLayout();
  const tabBarHeight = useCompactTabBarHeight();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const isAdmin = useIsAdmin();
  const { percentage: advancePercentage, error: advanceRateError } = useBookingAdvanceRate();
  const items = useSelector(selectWishlistItems);
  const status = useSelector(selectWishlistStatus);
  const loadError = useSelector(selectWishlistError);
  const busyItemId = useSelector(selectWishlistBusyItemId);
  const mutating = useSelector(selectWishlistMutating);
  const [isStartingPayment, setIsStartingPayment] = useState(false);
  /** @type {[Record<string, string>, import("react").Dispatch<import("react").SetStateAction<Record<string, string>>>]} */
  const [photos, setPhotos] = useState({});
  const bodyguardIds = useMemo(
    () => [...new Set(items.map(wishlistBodyguardId).filter(Boolean))].sort(),
    [items],
  );
  /** @type {[null | { paymentSessionId: string; orderId: string; environment: "sandbox"|"production" }, Function]} */
  const [webCheckout, setWebCheckout] = useState(null);

  const loadWishlist = useCallback(() => {
    if (!sessionReady || !loggedIn || !clientId || !roleResolved || isAdmin) return;
    void dispatch(fetchWishlist());
  }, [clientId, dispatch, isAdmin, loggedIn, roleResolved, sessionReady]);

  useFocusEffect(loadWishlist);

  useEffect(() => {
    if (!loggedIn || isAdmin || bodyguardIds.length === 0) {
      setPhotos({});
      return undefined;
    }

    let cancelled = false;

    async function loadPhotos() {
      /** @type {Record<string, string>} */
      const next = {};

      try {
        const profiles = await getUnlockedProfiles({ entity_type: "bodyguard" });
        await Promise.all(
          profiles.map(async (profile) => {
            if (!profile?.id) return;
            const url = await getUnblurredBodyguardPhotoUrl(profile.photo_url);
            if (url) next[profile.id] = url;
          }),
        );
      } catch {
        // Individual profile reads below still fill photos we can show.
      }

      const missing = bodyguardIds.filter((id) => !next[id]);
      await Promise.all(
        missing.map(async (id) => {
          try {
            const data = await getUnlockedProfile(id);
            const url = await getUnblurredBodyguardPhotoUrl(data?.profile?.photo_url);
            if (url) next[id] = url;
          } catch {
            // Keep the person mark when this profile photo cannot be loaded.
          }
        }),
      );

      if (!cancelled) setPhotos(next);
    }

    void loadPhotos();
    return () => {
      cancelled = true;
    };
  }, [bodyguardIds, isAdmin, loggedIn]);

  const handleView = useCallback(
    (item) => {
      const profileId = wishlistBodyguardId(item);
      if (!profileId) return;

      router.push({
        pathname: PROFILE_PATH,
        params: {
          profileId,
          from: "wishlist",
          ...(item.location ? { locationLabel: item.location } : {}),
          ...(wishlistItemCategory(item) ? { category: wishlistItemCategory(item) } : {}),
        },
      });
    },
    [router],
  );

  const handleRemove = useCallback(
    async (item) => {
      if (busyItemId) return;
      const result = await dispatch(removeFromWishlist({ itemId: item.id }));
      toastIfRejected(result, "Could not remove item");
    },
    [busyItemId, dispatch],
  );

  const handleCheckoutAll = useCallback(async () => {
    if (busyItemId || mutating || isStartingPayment) return;

    const result = await dispatch(checkoutWishlistAll());
    if (result.meta.requestStatus === "rejected") {
      toastIfRejected(result, "Could not check out your wishlist");
      return;
    }

    const failed = result.payload?.failed ?? [];
    const checkout = result.payload?.checkout;
    if (failed.length > 0) {
      Toast.show({
        type: "info",
        text1:
          failed.length === 1
            ? "1 item could not be checked out"
            : `${failed.length} items could not be checked out`,
        text2: failed[0]?.message,
      });
    }

    if (!checkout?.paymentSessionId || !checkout?.cashfreeOrderId) {
      if (failed.length === 0) {
        Toast.show({
          type: "error",
          text1: "Could not start payment",
        });
      }
      return;
    }

    setIsStartingPayment(true);
    try {
      if (shouldOpenWebCashfreeCheckout()) {
        setWebCheckout({
          paymentSessionId: checkout.paymentSessionId,
          orderId: checkout.cashfreeOrderId,
          environment: checkout.environment ?? "sandbox",
        });
        return;
      }

      Toast.show({
        type: "success",
        text1: "Orders created",
        text2: "Complete the payment from your bookings.",
      });
    } finally {
      setIsStartingPayment(false);
    }
  }, [busyItemId, dispatch, isStartingPayment, mutating]);

  const handleWebCheckoutComplete = (cashfreeOrderId) => {
    setWebCheckout(null);
    router.replace({
      pathname: PAYMENT_RETURN_PATH,
      params: { order_id: cashfreeOrderId },
    });
  };

  const isLoading = loggedIn && (status === "idle" || (status === "loading" && items.length === 0));

  if (isAdmin) {
    return (
      <ScreenContainer
        fullWidth={isWideLayout}
        edgeToEdge={!isWideLayout}
        shellBackground={isWideLayout ? "#F4F5F7" : "#FFFFFF"}
        className={isWideLayout ? "pb-0 pt-4" : "pb-0"}
        innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
      >
        <View className="min-h-0 min-w-0 w-full flex-1 items-center justify-center px-6">
          <View
            className={`w-full max-w-md items-center bg-white px-6 py-12 ${
              isWideLayout ? "rounded-[28px]" : "rounded-[22px]"
            }`}
          >
            <View className="h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
              <Ionicons name="heart-outline" size={28} color="#171717" />
            </View>
            <Text className="mt-4 text-center text-base font-bold text-neutral-900">
              Wishlist is not available for admins
            </Text>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      fullWidth={isWideLayout}
      edgeToEdge={!isWideLayout}
      shellBackground={isWideLayout ? "#F4F5F7" : "#FFFFFF"}
      className={isWideLayout ? "pb-0 pt-4" : "pb-0"}
      innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
    >
      <WishlistLayout
        compact={!isWideLayout}
        isLoading={isLoading}
        loadError={status === "failed" ? loadError : null}
        onRetry={loadWishlist}
        items={items}
        busyItemId={busyItemId}
        photos={photos}
        onView={handleView}
        onRemove={(item) => void handleRemove(item)}
        onCheckoutAll={() => void handleCheckoutAll()}
        checkoutAllBusy={mutating || isStartingPayment}
        isLoggedIn={loggedIn}
        advancePercentage={advancePercentage}
        advanceRateError={advanceRateError}
      />
      {webCheckout ? (
        <CashfreeCheckoutModal
          visible
          paymentSessionId={webCheckout.paymentSessionId}
          orderId={webCheckout.orderId}
          environment={webCheckout.environment}
          onClose={() => setWebCheckout(null)}
          onComplete={handleWebCheckoutComplete}
        />
      ) : null}
    </ScreenContainer>
  );
}
