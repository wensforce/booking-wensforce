import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCatalog,
  resetCatalog,
  selectProducts,
} from "../../app/store/slices/catalog.slice";
import {
  createCatalogEntry,
  deleteCatalogEntry,
  updateCatalogEntry,
} from "../../api/product.api";
import { getApiErrorMessage } from "../../lib/apiError";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import { useIsAdmin } from "../../hooks/useIsAdmin";
import { useProductIdParam } from "../../lib/useProductIdParam";
import CatalogDeleteDialog from "./CatalogDeleteDialog";
import ComingSoon from "./ComingSoon";
import CatalogEntryForm from "./CatalogEntryForm";
import CatalogMediaForm from "./CatalogMediaForm";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import { useNavigationBufferLoader } from "../../hooks/useNavigationBufferLoader";
import SwipeTutorialOverlay from "../bodyguard/SwipeTutorialOverlay";
import {
  CATEGORY_SWIPE_TUTORIAL_KEY,
  hasSeenSwipeTutorial,
  markSwipeTutorialSeen,
} from "../../utils/storage";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { Carousel } from "react-native-reanimated-carousel";
import { SafeAreaView } from "react-native-safe-area-context";
import SubCategoryPopup from "./SubCategoryPopup";
import ServiceTypePagePopupEnter from "./ServiceTypePagePopupEnter";
import TierCard from "./TierCard";
import {
  NESTED_HOME_EDGE_PADDING,
  nestedHomeScrollEndPadding,
} from "../../lib/homeFlowChrome";
import { useResolvedCatalogAssets } from "../../hooks/useResolvedImageSources";
import { useIsWideAppLayout } from "../../lib/useIsWideAppLayout";

const PAGE_BG = "#FFFFFF";
const COMPACT_CARD_SCALE = 0.77;
/**
 * Shortest screen side for an open foldable or a tablet.
 * Phones stay on the swipe pager, including in landscape.
 */
const TABLET_FOLD_MIN_SHORT_SIDE = 600;

/**
 * @param {unknown} value
 * @returns {string}
 */
function readParam(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].trim();
  return "";
}

/**
 * One swipe-pager page. Driven on the UI thread by the carousel's relative
 * progress (-1 = previous, 0 = active, 1 = next): neighbours scale and fade a little.
 *
 * @param {object} props
 * @param {number} props.width
 * @param {number} props.height
 * @param {import("react-native-reanimated").SharedValue<number>} props.relativeProgress
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
function PagerPage({ width, height, relativeProgress, children }) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      relativeProgress.value,
      [-1, 0, 1],
      [0.75, 1, 0.75],
      Extrapolation.CLAMP,
    ),
    transform: [
      {
        scale: interpolate(
          relativeProgress.value,
          [-1, 0, 1],
          [0.95, 1, 0.95],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <Animated.View
      style={[
        { width, height, paddingHorizontal: 20, backgroundColor: PAGE_BG },
        animatedStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Pagination dot whose width / opacity follow the carousel's fractional page index.
 *
 * @param {object} props
 * @param {number} props.index
 * @param {import("react-native-reanimated").SharedValue<number>} props.progress
 * @returns {import("react").ReactElement}
 */
function PagerDot({ index, progress }) {
  const style = useAnimatedStyle(() => {
    const input = [index - 1, index, index + 1];
    return {
      width: interpolate(progress.value, input, [5, 16, 5], Extrapolation.CLAMP),
      opacity: interpolate(
        progress.value,
        input,
        [0.35, 1, 0.35],
        Extrapolation.CLAMP,
      ),
    };
  });

  return (
    <Animated.View
      className="rounded-full"
      style={[{ height: 5, backgroundColor: "#F5B400" }, style]}
    />
  );
}

/** Fills nested home inset so #FFFFFF covers wide + phone layouts. */
const PAGE_SHELL_STYLE = {
  flex: 1,
  backgroundColor: PAGE_BG,
  marginHorizontal: -NESTED_HOME_EDGE_PADDING,
  marginTop: -NESTED_HOME_EDGE_PADDING,
  paddingHorizontal: NESTED_HOME_EDGE_PADDING,
  paddingTop: NESTED_HOME_EDGE_PADDING,
};

/**
 * @param {object} props
 * @param {import("react").ReactNode} props.children
 * @param {string} [props.className=""]
 * @returns {import("react").ReactElement}
 */
function PageShell({ children, className = "" }) {
  return (
    <View className={`min-h-0 flex-1 ${className}`} style={PAGE_SHELL_STYLE}>
      {children}
    </View>
  );
}

/**
 * @typedef {object} ServiceTier
 * @property {string} [id]
 * @property {string} key
 * @property {string} title
 * @property {string} description
 * @property {string[]} tags
 * @property {string} [imageKey]
 * @property {string} [imageWideKey]
 * @property {string} [iconKey]
 * @property {string} [storedIconKey]
 * @property {() => void} [onPress]
 */

/**
 * Shared category type page — stacked cards on desktop, swipe pager on phone.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} props.titleAccent
 * @param {string} props.subtitle
 * @param {ServiceTier[]} props.tiers
 * @param {string} [props.subcategoryTitle]
 * @param {(payload: { tier: ServiceTier; subcategory?: { key: string; title: string } }) => void} [props.onSelect]
 * @param {boolean} [props.isLoading=false]
 * @param {string} [props.errorMessage]
 * @param {"cover"|"contain"} [props.imageFit="cover"] - Card photo fit for compact and wide layouts.
 * @param {[number, number]} [props.wideImageAspect] - Wide card photo ratio.
 * @param {{ image?: [number, number], wide?: [number, number] }} [props.cropAspects] - Admin crop ratios.
 * @param {boolean} [props.wideCardsOnTablet=false] - Stacked wide cards on tablets and open foldables.
 * @returns {import("react").ReactElement}
 */
export default function ServiceTypePage({
  title,
  titleAccent,
  subtitle,
  tiers,
  subcategoryTitle = "Choose Type",
  onSelect,
  isLoading = false,
  errorMessage,
  imageFit = "cover",
  wideImageAspect,
  cropAspects,
  wideCardsOnTablet = false,
}) {
  const isWideLayout = useIsWideAppLayout();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isTabletOrFold =
    wideCardsOnTablet &&
    Math.min(windowWidth, windowHeight) >= TABLET_FOLD_MIN_SHORT_SIDE;
  const useStackedCards = isWideLayout || isTabletOrFold;
  const isAdmin = useIsAdmin();
  const dispatch = useDispatch();
  const routeProductId = useProductIdParam();
  const params = useLocalSearchParams();
  const products = useSelector(selectProducts);
  const productSlug = readParam(params.productSlug);
  const productId = useMemo(() => {
    if (routeProductId) return routeProductId;
    if (!productSlug) return "";
    return products.find((row) => row.slug === productSlug)?.id ?? "";
  }, [productSlug, products, routeProductId]);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [editingTier, setEditingTier] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const visibleTiers = useMemo(
    () => (isAdmin ? tiers : tiers.filter((tier) => tier.isActive !== false)),
    [isAdmin, tiers],
  );
  const tierAssetItems = useMemo(
    () =>
      visibleTiers.map((tier) => ({
        key: tier.key,
        imageKey: useStackedCards
          ? tier.imageWideKey || tier.imageKey
          : tier.imageKey,
        iconKey: tier.iconKey,
      })),
    [visibleTiers, useStackedCards],
  );
  const { imageSources: tierImages, iconSources: tierIcons } =
    useResolvedCatalogAssets(tierAssetItems);
  const [pagerSize, setPagerSize] = useState({ width: 0, height: 0 });
  /** Compact card height — 30% smaller than the available pager area. */
  const cardHeight = Math.round(pagerSize.height * COMPACT_CARD_SCALE);
  const [activeTier, setActiveTier] = useState(null);
  /** Fractional page index (0..n-1) reported by the carousel — drives the dots. */
  const progress = useSharedValue(0);
  /** True once the navigation transition has settled and content had a frame to render. */
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    let inner;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setIsSettled(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, []);

  const contentReady =
    isSettled && (useStackedCards || pagerSize.width > 0 || isLoading || errorMessage);
  const [showTutorial, setShowTutorial] = useState(false);
  const canShowTutorial =
    !useStackedCards &&
    isSettled &&
    pagerSize.width > 0 &&
    !isLoading &&
    !errorMessage &&
    visibleTiers.length > 1;

  // First visit only: show the swipe tutorial; "Got it" persists the flag.
  useEffect(() => {
    if (!canShowTutorial) {
      setShowTutorial(false);
      return undefined;
    }

    let cancelled = false;
    void (async () => {
      const seen = await hasSeenSwipeTutorial(CATEGORY_SWIPE_TUTORIAL_KEY);
      if (!cancelled && !seen) setShowTutorial(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [canShowTutorial]);

  const dismissTutorial = useCallback(() => setShowTutorial(false), []);
  const confirmTutorial = useCallback(() => {
    setShowTutorial(false);
    void markSwipeTutorialSeen(CATEGORY_SWIPE_TUTORIAL_KEY);
  }, []);

  /** True from the moment a selection is made until this screen is left / refocused. */
  const { isNavigating, startNavigation } = useNavigationBufferLoader();

  const loadingOverlay =
    contentReady && !isNavigating ? null : (
      <BubbleBufferLoader overlay />
    );

  const handleTierPress = useCallback(
    (tier) => {
      if (isNavigating) return;

      if (tier.id) {
        setActiveTier(tier);
        return;
      }

      startNavigation();
      if (onSelect) {
        onSelect({ tier });
        return;
      }

      tier.onPress?.();
    },
    [onSelect, isNavigating, startNavigation],
  );

  const handleSubcategorySelect = useCallback(
    (subcategory) => {
      const tier = activeTier;
      setActiveTier(null);
      if (tier && onSelect) {
        startNavigation();
        onSelect({ tier, subcategory });
      }
    },
    [activeTier, onSelect, startNavigation],
  );

  const handleCreateCategory = useCallback(
    async (entry) => {
      if (!productId) return null;
      return createCatalogEntry({
        type: "category",
        parent_id: productId,
        ...entry,
      });
    },
    [productId],
  );

  const reloadCatalog = useCallback(async () => {
    dispatch(resetCatalog());
    await dispatch(fetchCatalog());
  }, [dispatch]);

  const finishCreateCategory = useCallback(async () => {
    await reloadCatalog();
    setAddCategoryOpen(false);
  }, [reloadCatalog]);

  const handleEditCategory = useCallback(
    async (entry) => {
      if (!editingTier?.id) return;
      await updateCatalogEntry(editingTier.id, entry);
      await reloadCatalog();
      setEditingTier(null);
    },
    [editingTier, reloadCatalog],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete?.id || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await deleteCatalogEntry(pendingDelete.id);
      await reloadCatalog();
      setPendingDelete(null);
    } catch (error) {
      setDeleteError(
        getApiErrorMessage(
          error,
          "Profiles still use this category. Edit or delete those profiles first.",
        ),
      );
    } finally {
      setDeleteBusy(false);
    }
  }, [deleteBusy, pendingDelete, reloadCatalog]);

  const header = (
    <View
      className={useStackedCards ? "mb-6 gap-1.5" : "mb-2 items-center gap-0.5"}
    >
      <Text
        className={`font-bold text-neutral-900 ${
          useStackedCards ? "text-3xl" : "text-center text-lg"
        }`}
        numberOfLines={useStackedCards ? undefined : 1}
      >
        {title}{" "}
        <Text className="text-primary">{titleAccent}</Text>
      </Text>
      <Text
        className={`text-neutral-500 ${
          useStackedCards ? "text-base" : "text-center text-xs"
        }`}
        numberOfLines={useStackedCards ? undefined : 1}
      >
        {subtitle}
      </Text>
    </View>
  );

  const addCategoryButton =
    isAdmin && productId ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add category"
        onPress={() => setAddCategoryOpen(true)}
        className="flex-row items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-4 active:opacity-80"
      >
        <Ionicons name="add" size={18} color="#171717" />
        <Text className="text-sm font-semibold text-neutral-900">Add category</Text>
      </Pressable>
    ) : null;

  const addCategoryModal = (
    <Modal
      visible={addCategoryOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setAddCategoryOpen(false)}
    >
      <View
        className="flex-1"
        style={Platform.OS === "web" ? { minHeight: "100%" } : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close add category form"
          onPress={() => setAddCategoryOpen(false)}
          className="absolute inset-0 bg-black/45"
        />
        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-center px-4">
        <View className="w-full max-w-[440px] rounded-3xl bg-white p-5">
          <CatalogEntryForm
            title="Add category"
            submitLabel="Add category"
            defaultSortOrder={tiers.length}
            cropAspects={cropAspects}
            onSubmit={handleCreateCategory}
            onFinished={finishCreateCategory}
            onCancel={() => setAddCategoryOpen(false)}
          />
        </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );

  const editCategoryModal = (
    <Modal
      visible={Boolean(editingTier)}
      transparent
      animationType="fade"
      onRequestClose={() => setEditingTier(null)}
    >
      <View
        className="flex-1"
        style={Platform.OS === "web" ? { minHeight: "100%" } : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close edit category form"
          onPress={() => setEditingTier(null)}
          className="absolute inset-0 bg-black/45"
        />
        <KeyboardAwareScrollView className="flex-1" contentContainerClassName="grow items-center justify-center px-4">
        <View className="w-full max-w-[440px] rounded-3xl bg-white p-5">
          {editingTier ? (
            <CatalogMediaForm
              key={editingTier.id}
              title={`Edit ${editingTier.title}`}
              entryId={editingTier.id}
              imageKey={editingTier.storedImageKey}
              imageWideKey={editingTier.storedImageWideKey}
              isActive={editingTier.isActive !== false}
              cropAspects={cropAspects}
              onSubmit={handleEditCategory}
              onCancel={() => setEditingTier(null)}
            />
          ) : null}
        </View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );

  const deleteCategoryModal = (
    <Modal
      visible={Boolean(pendingDelete)}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!deleteBusy) setPendingDelete(null);
      }}
    >
      <View
        className="flex-1 items-center justify-center px-4"
        style={Platform.OS === "web" ? { minHeight: "100%" } : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close delete category"
          onPress={() => {
            if (!deleteBusy) setPendingDelete(null);
          }}
          className="absolute inset-0 bg-black/45"
        />
        <View className="w-full max-w-[440px] rounded-3xl bg-white p-5">
          {pendingDelete ? (
            <CatalogDeleteDialog
              name={pendingDelete.title}
              error={deleteError}
              busy={deleteBusy}
              onCancel={() => {
                if (!deleteBusy) setPendingDelete(null);
              }}
              onConfirm={() => void handleConfirmDelete()}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );

  const popup = (
    <SubCategoryPopup
      visible={Boolean(activeTier)}
      categoryId={activeTier?.id}
      title={subcategoryTitle}
      onSelect={handleSubcategorySelect}
      onClose={() => setActiveTier(null)}
    />
  );

  if (useStackedCards) {
    if (isLoading) {
      return (
        <PageShell className="items-center justify-center">
          <BubbleBufferLoader />
        </PageShell>
      );
    }

    if (errorMessage) {
      return (
        <PageShell className="items-center justify-center px-6">
          <Text className="text-center text-neutral-600">{errorMessage}</Text>
        </PageShell>
      );
    }

    return (
      <View style={{ flex: 1, minHeight: 0 }}>
        <PageShell>
          <ScrollView
            className="flex-1"
            style={{ backgroundColor: PAGE_BG }}
            showsVerticalScrollIndicator={false}
            contentContainerClassName="pb-8"
            contentContainerStyle={{
              flexGrow: 1,
              backgroundColor: PAGE_BG,
              paddingBottom: nestedHomeScrollEndPadding(),
            }}
          >
            {header}
            <View className="gap-4">
              {visibleTiers.length === 0 ? <ComingSoon /> : null}
              {visibleTiers.map((tier) => (
                <TierCard
                  key={tier.key}
                  iconImage={tierIcons[tier.key]}
                  title={tier.title}
                  description={tier.description}
                  tags={tier.tags}
                  image={tierImages[tier.key]}
                  imageFit={imageFit}
                  imageAspect={wideImageAspect}
                  inactive={tier.isActive === false}
                  onPress={() => handleTierPress(tier)}
                  onEdit={isAdmin ? () => setEditingTier(tier) : undefined}
                  onDelete={
                    isAdmin
                      ? () => {
                          setDeleteError("");
                          setPendingDelete(tier);
                        }
                      : undefined
                  }
                />
              ))}
              {addCategoryButton}
            </View>
          </ScrollView>
        </PageShell>
        {popup}
        {addCategoryModal}
        {editCategoryModal}
        {deleteCategoryModal}
        {loadingOverlay}
      </View>
    );
  }

  let compactScreen;

  if (isLoading) {
    compactScreen = (
      <PageShell className="items-center justify-center">
        <BubbleBufferLoader />
      </PageShell>
    );
  } else if (errorMessage) {
    compactScreen = (
      <PageShell className="items-center justify-center px-6">
        <Text className="text-center text-neutral-600">{errorMessage}</Text>
      </PageShell>
    );
  } else if (visibleTiers.length === 0) {
    compactScreen = (
      <PageShell>
        <View className="px-5 pt-2">{header}</View>
        <ComingSoon />
        {addCategoryButton ? <View className="px-5">{addCategoryButton}</View> : null}
      </PageShell>
    );
  } else {
    compactScreen = (
      <>
        <PageShell>
          <View
            className="min-h-0 flex-1"
            style={{ backgroundColor: PAGE_BG }}
          >
            <View
              pointerEvents="none"
              style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
              onLayout={(event) => {
                const { width, height } = event.nativeEvent.layout;
                if (width <= 0 || height <= 0) return;
                setPagerSize((current) => {
                  // Measure the empty slot, not the card. Keep the first height so
                  // the carousel mounting cannot resize the card.
                  if (current.height > 0) {
                    const nextWidth = Math.floor(width);
                    if (Math.abs(nextWidth - current.width) <= 1) return current;
                    return { width: nextWidth, height: current.height };
                  }
                  return {
                    width: Math.floor(width),
                    height: Math.floor(height),
                  };
                });
              }}
            />
            <View
              className="min-h-0 flex-1 items-center justify-center"
              style={{ overflow: "hidden" }}
            >
            <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
              {header}
            </View>
            {pagerSize.width > 0 && pagerSize.height > 0 ? (
              <Carousel
                data={visibleTiers}
                loop={false}
                itemSize={pagerSize.width}
                snapMode="page"
                overscrollEnabled={false}
                renderWindowSize={3}
                progress={progress}
                animation={{ type: "spring", damping: 22, stiffness: 190, mass: 0.9 }}
                keyExtractor={(item) => item.key}
                style={{
                  width: pagerSize.width,
                  height: cardHeight,
                  backgroundColor: PAGE_BG,
                }}
                renderItem={({ item, relativeProgress }) => (
                  <PagerPage
                    width={pagerSize.width}
                    height={cardHeight}
                    relativeProgress={relativeProgress}
                  >
                    <TierCard
                      compact
                      iconImage={tierIcons[item.key]}
                      title={item.title}
                      description={item.description}
                      tags={item.tags}
                      image={tierImages[item.key]}
                      imageFit={imageFit}
                      inactive={item.isActive === false}
                      onPress={() => handleTierPress(item)}
                      onEdit={isAdmin ? () => setEditingTier(item) : undefined}
                      onDelete={
                        isAdmin
                          ? () => {
                              setDeleteError("");
                              setPendingDelete(item);
                            }
                          : undefined
                      }
                    />
                  </PagerPage>
                )}
              />
            ) : null}
            </View>
          </View>

          <View className="items-center gap-1 py-2">
            <View className="flex-row items-center gap-1">
              {visibleTiers.map((tier, index) => (
                <PagerDot
                  key={tier.key}
                  index={index}
                  progress={progress}
                />
              ))}
            </View>
            <View className="flex-row items-center gap-1">
              <Ionicons
                name="swap-horizontal-outline"
                size={12}
                color="#737373"
              />
              <Text className="text-[10px] font-medium text-neutral-500">
                Swipe to explore
              </Text>
            </View>
            {addCategoryButton ? (
              <View className="w-full px-5 pt-2">{addCategoryButton}</View>
            ) : null}
          </View>
          {showTutorial ? (
            <SwipeTutorialOverlay
              variant="category"
              title="Swipe to see more categories"
              subtitle="Drag a card left or right to browse through categories."
              onDismiss={dismissTutorial}
              onGotIt={confirmTutorial}
            />
          ) : null}
        </PageShell>
        {popup}
        {addCategoryModal}
        {editCategoryModal}
        {deleteCategoryModal}
      </>
    );
  }

  return (
    <ServiceTypePagePopupEnter>
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, minHeight: 0, backgroundColor: PAGE_BG }}
      >
        {compactScreen}
        {loadingOverlay}
      </SafeAreaView>
    </ServiceTypePagePopupEnter>
  );
}
