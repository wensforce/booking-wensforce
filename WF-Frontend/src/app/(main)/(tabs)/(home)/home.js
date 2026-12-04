import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import HomeCompactLayout from "../../../../components/home/HomeCompactLayout";
import HomeWideLayout from "../../../../components/home/HomeWideLayout";
import { useIsAdmin } from "../../../../hooks/useIsAdmin";
import { useNavigationBufferLoader } from "../../../../hooks/useNavigationBufferLoader";
import { navigateWhenReady, prefetchRoute } from "../../../../lib/navigateWhenReady";
import { useIsWideAppLayout } from "../../../../lib/useIsWideAppLayout";
import { ADMIN_PRODUCT_IDENTIFIER_PATH } from "../../../../components/home/homeServices";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
} from "../../../store/slices/auth.slice";
import {
  fetchWishlist,
  selectWishlistMutating,
  selectWishlistStatus,
} from "../../../store/slices/wishlist.slice";

/**
 * Home screen — offer carousel and service tiles.
 *
 * @returns {import("react").ReactElement}
 */
export default function HomeScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const isWideLayout = useIsWideAppLayout();
  const isAdmin = useIsAdmin();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const wishlistStatus = useSelector(selectWishlistStatus);
  const wishlistMutating = useSelector(selectWishlistMutating);
  const { startNavigation, BufferOverlay } = useNavigationBufferLoader();

  useFocusEffect(
    useCallback(() => {
      if (!sessionReady || !loggedIn || !clientId) return;
      if (wishlistStatus !== "idle" || wishlistMutating) return;
      void dispatch(fetchWishlist());
    }, [clientId, dispatch, loggedIn, sessionReady, wishlistMutating, wishlistStatus]),
  );

  const pushProduct = useCallback(
    async (href) => {
      startNavigation();
      await prefetchRoute(router, href);
      navigateWhenReady(() => {
        router.push(href);
      });
    },
    [router, startNavigation],
  );

  const navigateToProductType = useCallback(
    (target) => {
      const slug = target?.params?.productSlug;
      if (isAdmin && slug) {
        void pushProduct({
          pathname: ADMIN_PRODUCT_IDENTIFIER_PATH,
          params: {
            productId: target.params.productId,
            productSlug: slug,
            productName: target.params.productName ?? "",
          },
        });
        return;
      }

      void pushProduct(target);
    },
    [isAdmin, pushProduct],
  );

  return (
    <View style={{ flex: 1 }}>
      {isWideLayout ? (
        <HomeWideLayout navigateToProductType={navigateToProductType} />
      ) : (
        <HomeCompactLayout navigateToProductType={navigateToProductType} />
      )}
      {BufferOverlay}
    </View>
  );
}
