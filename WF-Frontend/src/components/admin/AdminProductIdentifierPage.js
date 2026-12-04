import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useIsAdmin } from "../../hooks/useIsAdmin";
import {
  ADMIN_LISTING_PATH,
  PRODUCT_SLUG_TO_TYPE_PATH,
} from "../home/homeServices";
import RoleLookupError from "../auth/RoleLookupError";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectRoleError,
  selectRoleResolved,
} from "../../app/store/slices/auth.slice";

/**
 * @typedef {object} IdentifierProduct
 * @property {string} slug
 * @property {string} [id]
 * @property {string} [name]
 */

const CATALOG_OPTIONS = [
  {
    key: "dummy",
    title: "Dummy",
    description: "Guest teaser catalog — the same dummy listings visitors see.",
  },
  {
    key: "real",
    title: "Real",
    description: "Live catalog on the platform — admin directory.",
  },
];

/**
 * @param {object} props
 * @param {IdentifierProduct} props.product
 * @returns {import("react").ReactElement}
 */
export default function AdminProductIdentifierPage({ product }) {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const roleError = useSelector(selectRoleError);

  const slug = product?.slug ?? "";
  const productName = product?.name?.trim() || "Product";
  const clientPath = PRODUCT_SLUG_TO_TYPE_PATH[slug];

  const listingParams = useMemo(
    () => ({
      ...(product?.id ? { productId: product.id } : {}),
      ...(slug ? { productSlug: slug } : {}),
      ...(product?.name ? { productName: product.name } : {}),
    }),
    [product?.id, product?.name, slug],
  );

  const openClientFlow = useCallback(() => {
    if (clientPath) {
      router.replace({
        pathname: clientPath,
        params: listingParams,
      });
      return;
    }
    router.replace("/(main)/(tabs)/home");
  }, [clientPath, listingParams, router]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(main)/(tabs)/home");
  }, [router]);

  useEffect(() => {
    if (!sessionReady) return;
    if (roleError) return;
    if (!loggedIn || (roleResolved && !isAdmin)) {
      openClientFlow();
    }
  }, [isAdmin, loggedIn, openClientFlow, roleError, roleResolved, sessionReady]);

  const handleManageCategories = useCallback(() => {
    if (!clientPath) return;
    router.push({
      pathname: clientPath,
      params: listingParams,
    });
  }, [clientPath, listingParams, router]);

  const handleSelect = useCallback(
    (key) => {
      router.push({
        pathname: ADMIN_LISTING_PATH,
        params: {
          ...listingParams,
          catalog: key === "dummy" ? "dummy" : "real",
        },
      });
    },
    [listingParams, router],
  );

  if (roleError) {
    return <RoleLookupError />;
  }

  if (!sessionReady || (loggedIn && !roleResolved) || !isAdmin) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <BubbleBufferLoader />
      </View>
    );
  }

  return (
    <View className="min-h-0 min-w-0 w-full flex-1 bg-white">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5 pb-10"
      >
        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={goBack}
              className="h-9 w-9 items-center justify-center rounded-full active:opacity-80"
            >
              <Ionicons name="chevron-back" size={22} color="#171717" />
            </Pressable>
            <Text className="flex-1 text-xl font-bold text-neutral-900">
              {productName}
            </Text>
          </View>
          <Text className="pl-11 text-sm text-neutral-500">
            Categories and catalog for this product.
          </Text>
        </View>

        {clientPath ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage categories"
            onPress={handleManageCategories}
            className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 active:opacity-90"
          >
            <Ionicons name="grid-outline" size={18} color="#171717" />
            <Text className="text-base font-semibold text-neutral-900">
              Manage categories
            </Text>
          </Pressable>
        ) : null}

        <View className="gap-2">
          <Text className="text-sm font-semibold text-neutral-900">
            Product identifier
          </Text>
          {CATALOG_OPTIONS.map((option) => (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={option.title}
              onPress={() => handleSelect(option.key)}
              className="flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 active:opacity-80"
            >
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="text-base font-semibold text-neutral-900">
                  {option.title}
                </Text>
                <Text className="text-sm leading-5 text-neutral-500">
                  {option.description}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#A3A3A3" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
