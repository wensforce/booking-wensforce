import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import {
  getLockedProfiles,
  getUnlockedProfiles,
  unlockProfile,
} from "../../../../../api/profile.api";
import { getGuestProfiles } from "../../../../../api/guest.api";
import { getClientProfile, getCredits } from "../../../../../api/client.api";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
} from "../../../../store/slices/auth.slice";
import {
  getGuestDefaultProfile,
  mapGuestDefaultProfiles,
} from "../../../../../lib/guestDefaultProfiles";
import {
  canGuestUnlockAnother,
  deductGuestCredits,
  isGuestPreviewProfile,
  unlockGuestProfile,
} from "../../../../../lib/guestWallet";
import {
  ensureGuestCredits,
  getGuestUnlockedIds,
  markSwipeTutorialSeen,
} from "../../../../../utils/storage";
import BodyguardListingCard from "../../../../../components/bodyguard/BodyguardListingCard";
import BodyguardListingCityFilter from "../../../../../components/bodyguard/BodyguardListingCityFilter";
import BodyguardListingCompactLayout from "../../../../../components/bodyguard/BodyguardListingCompactLayout";
import BodyguardListingSubcategoryNav, {
  normalizeBodyguardSubcategory,
} from "../../../../../components/bodyguard/BodyguardListingSubcategoryNav";
import BodyguardListingWideLayout from "../../../../../components/bodyguard/BodyguardListingWideLayout";
import BodyguardLoadMoreCarouselCard from "../../../../../components/bodyguard/BodyguardLoadMoreCarouselCard";
import RevealBodyguardConfirmSheet, {
  unlockDurationMessage,
} from "../../../../../components/bodyguard/RevealBodyguardConfirmSheet";
import LoginRequiredSheet from "../../../../../components/auth/LoginRequiredSheet";
import { getApiErrorMessage } from "../../../../../lib/apiError";
import {
  navigateWhenReady,
  prefetchRoute,
} from "../../../../../lib/navigateWhenReady";
import Toast from "../../../../../lib/toast";
import BubbleBufferLoader from "../../../../../components/layout/BubbleBufferLoader";
import { HOME_SHELL_BACKGROUND } from "../../../../../components/layout/ScreenContainer";
import ServiceTypePagePopupEnter from "../../../../../components/services/ServiceTypePagePopupEnter";
import { parseListingCategory } from "../../../../../lib/bookingCategory";
import {
  isBodyguardUnlockedForClient,
  requiresCreditUnlock,
  resolveUnlockedBodyguardProfile,
} from "../../../../../lib/bodyguardUnlockState";
import { useIsWideAppLayout } from "../../../../../lib/useIsWideAppLayout";
import { useProductIdParam } from "../../../../../lib/useProductIdParam";
import { useNavigationBufferLoader } from "../../../../../hooks/useNavigationBufferLoader";
import { useCategories } from "../../../../../hooks/useCategories";
import { useSubCategory } from "../../../../../hooks/useSubCategory";

const PROFILE_PATH = "/(main)/(tabs)/(home)/unlocked.profile";
const LOAD_MORE_CAROUSEL_ID = "__load_more__";
/** Top inset for the compact listing. The profile index supplies the bottom space. */
const COMPACT_PAGE_VERTICAL_PADDING = 12;

/**
 * @param {unknown} value
 * @returns {string|undefined}
 */
function parseSubcategory(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !raw.trim()) {
    return undefined;
  }

  return raw.trim();
}

/**
 * Locked bodyguard listing — swipe carousel on phone / tablet, 3-up carousel on desktop.
 *
 * @returns {import("react").ReactElement}
 */
export default function BodyguardListingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const isWideLayout = useIsWideAppLayout();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const category = parseListingCategory(params.category);
  const sub_category = normalizeBodyguardSubcategory(
    parseSubcategory(params.sub_category),
  );
  const productId = useProductIdParam();
  const routeCategoryId = parseSubcategory(params.categoryId);
  const { categories } = useCategories(productId, "bodyguard");
  const listingCategoryId = useMemo(() => {
    if (routeCategoryId) return routeCategoryId;

    const match = categories.find((row) => {
      const slug = typeof row.slug === "string" ? row.slug.toLowerCase() : "";
      const fromSlug = slug.includes("permanent") ? "permanent" : "event";
      return fromSlug === category;
    });
    return match?.id ?? null;
  }, [categories, category, routeCategoryId]);
  const { subCategories } = useSubCategory(listingCategoryId);
  const subcategoryTabs = useMemo(
    () =>
      subCategories
        .filter((row) => row.is_active !== false)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((row) => ({
          key:
            normalizeBodyguardSubcategory(row.slug) ??
            row.slug ??
            row.id,
          label:
            typeof row.name === "string" && row.name.trim()
              ? row.name.trim()
              : row.slug ?? row.id,
        })),
    [subCategories],
  );

  /** @type {[string|null, import("react").Dispatch<import("react").SetStateAction<string|null>>]} */
  const [listingCity, setListingCity] = useState(null);
  const [profileCountry, setProfileCountry] = useState("India");
  const [profileState, setProfileState] = useState("");
  const [isProfileReady, setIsProfileReady] = useState(false);
  const listingCityInitializedRef = useRef(false);
  const [profiles, setProfiles] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadMoreCredit, setLoadMoreCredit] = useState(1);
  const [unlockExpiryHours, setUnlockExpiryHours] = useState(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [showLoadMoreConfirm, setShowLoadMoreConfirm] = useState(false);
  const [credits, setCredits] = useState(null);
  /** @type {[Record<string, import("../../../../../api/profile.api").UnlockedProfile>, import("react").Dispatch<import("react").SetStateAction<Record<string, import("../../../../../api/profile.api").UnlockedProfile>>>]} */
  const [unlockedProfiles, setUnlockedProfiles] = useState({});
  const [revealingId, setRevealingId] = useState(null);
  /** @type {[import("../../../../../api/profile.api").LockedProfile|null, import("react").Dispatch<import("react").SetStateAction<import("../../../../../api/profile.api").LockedProfile|null>>]} */
  const [confirmRevealProfile, setConfirmRevealProfile] = useState(null);
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);
  const [loginSheetMessage, setLoginSheetMessage] = useState(
    "Sign in to view this profile. Credits left on this device become your account balance.",
  );
  const { isNavigating, startNavigation, BufferOverlay } =
    useNavigationBufferLoader();

  const requestIdRef = useRef(0);
  const isLoadingMoreRef = useRef(false);
  const didApplyInitialCarouselIndex = useRef(false);
  /** @type {import("react").MutableRefObject<{ startIndex: number }|null>} */
  const pendingCarouselStartRef = useRef(null);
  const [carouselSession, setCarouselSession] = useState(0);
  const [carouselStartIndex, setCarouselStartIndex] = useState(0);
  const [carouselOriginReady, setCarouselOriginReady] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const showEmptyState =
    hasLoadedOnce && profiles.length === 0 && !loadError;

  const carouselData = useMemo(() => {
    if (profiles.length === 0) {
      return profiles;
    }

    if (!hasMore) {
      return profiles;
    }

    return [
      ...profiles,
      /** @type {import("../../../../../api/profile.api").LockedProfile} */ ({
        id: LOAD_MORE_CAROUSEL_ID,
        credit: loadMoreCredit,
      }),
    ];
  }, [hasMore, loadMoreCredit, profiles]);

  const carouselListKey = useMemo(
    () => profiles.map((profile) => profile.id).join("|"),
    [profiles],
  );

  const locationLabel = useMemo(() => {
    if (!loggedIn) {
      return "Sample profiles";
    }

    const city = listingCity?.trim();
    return city || "All locations";
  }, [listingCity, loggedIn]);

  const loadClientCity = useCallback(async () => {
    if (!sessionReady) return;

    if (!loggedIn) {
      setProfileCountry("India");
      setProfileState("");
      setListingCity(null);
      listingCityInitializedRef.current = false;
      setIsProfileReady(true);
      return;
    }

    try {
      const data = await getClientProfile();
      const profile = data.profile ?? {};
      const savedCity =
        typeof profile.city === "string" ? profile.city.trim() : "";
      setProfileCountry(
        typeof profile.country === "string" && profile.country.trim()
          ? profile.country.trim()
          : "India",
      );
      setProfileState(
        typeof profile.state === "string" ? profile.state.trim() : "",
      );

      if (!listingCityInitializedRef.current) {
        setListingCity(savedCity || null);
        listingCityInitializedRef.current = true;
      }
    } catch {
      setProfileCountry("India");
      setProfileState("");
    } finally {
      setIsProfileReady(true);
    }
  }, [loggedIn, sessionReady]);

  const walletOwnerRef = useRef(clientId);
  const walletRequestOwnerRef = useRef(clientId);
  walletRequestOwnerRef.current = clientId;

  const dropWalletForNewClient = useCallback(() => {
    if (walletOwnerRef.current === clientId) return;
    walletOwnerRef.current = clientId;
    setCredits(null);
    setUnlockedProfiles({});
  }, [clientId]);

  const loadCredits = useCallback(async () => {
    dropWalletForNewClient();

    if (!sessionReady) return;
    const ownerAtStart = clientId;

    try {
      if (loggedIn) {
        const data = await getCredits();
        if (walletRequestOwnerRef.current !== ownerAtStart) return;
        const amount = Number(data?.credit?.credits);
        setCredits(Number.isFinite(amount) ? amount : 0);
        return;
      }

      const amount = await ensureGuestCredits();
      if (walletRequestOwnerRef.current !== ownerAtStart) return;
      setCredits(Number.isFinite(amount) ? amount : 0);
    } catch {
      if (walletRequestOwnerRef.current !== ownerAtStart) return;
      setCredits(null);
    }
  }, [clientId, dropWalletForNewClient, loggedIn, sessionReady]);

  const loadUnlockedProfiles = useCallback(async () => {
    dropWalletForNewClient();

    if (!sessionReady) return;
    const ownerAtStart = clientId;

    try {
      if (loggedIn) {
        const data = await getUnlockedProfiles({
          entity_type: "bodyguard",
          category,
        });
        if (walletRequestOwnerRef.current !== ownerAtStart) return;
        const map = /** @type {Record<string, import("../../../../../api/profile.api").UnlockedProfile>} */ ({});

        for (const profile of data) {
          map[profile.id] = profile;
        }

        setUnlockedProfiles(map);
        return;
      }

      const ids = await getGuestUnlockedIds();
      setUnlockedProfiles(mapGuestDefaultProfiles(ids));
    } catch {
      // Keep what we already know on a failed refresh instead of re-locking cards.
      if (walletRequestOwnerRef.current !== ownerAtStart) return;
      setUnlockedProfiles((current) => (loggedIn ? current : {}));
    }
  }, [category, clientId, dropWalletForNewClient, loggedIn, sessionReady]);

  const openProfile = useCallback(
    async (profile) => {
      if (isNavigating) return;

      startNavigation();

      const href = {
        pathname: PROFILE_PATH,
        params: {
          profileId: profile.id,
          locationLabel,
          category,
        },
      };

      await prefetchRoute(router, href);

      navigateWhenReady(() => {
        router.push(href);
      });
    },
    [category, isNavigating, locationLabel, router, startNavigation],
  );

  const openRevealConfirm = useCallback(
    (profile) => {
      if (!requiresCreditUnlock(profile)) {
        return;
      }

      const cost = profile.credit ?? 0;

      if (credits !== null && credits < cost) {
        Toast.show({
          type: "error",
          text1: "Insufficient credits",
          text2: "Buy more credits to reveal this profile.",
        });
        return;
      }

      if (loggedIn) {
        setConfirmRevealProfile(profile);
        return;
      }

      void (async () => {
        const ids = await getGuestUnlockedIds();

        if (ids.includes(profile.id)) {
          if (isGuestPreviewProfile(profile, ids)) {
            openProfile(getGuestDefaultProfile(profile));
            return;
          }

          setLoginSheetMessage("Sign in to view this profile.");
          setLoginSheetVisible(true);
          return;
        }

        if (!canGuestUnlockAnother(ids)) {
          setLoginSheetMessage("Sign in to unlock more profiles.");
          setLoginSheetVisible(true);
          return;
        }

        setConfirmRevealProfile(profile);
      })();
    },
    [credits, loggedIn, openProfile],
  );

  const closeRevealConfirm = useCallback(() => {
    if (revealingId) return;
    setConfirmRevealProfile(null);
  }, [revealingId]);

  const executeReveal = useCallback(
    async (profile) => {
      const cost = profile.credit ?? 0;

      setRevealingId(profile.id);

      try {
        if (!loggedIn && requiresCreditUnlock(profile)) {
          const ids = await getGuestUnlockedIds();
          if (!ids.includes(profile.id) && !canGuestUnlockAnother(ids)) {
            setConfirmRevealProfile(null);
            setLoginSheetMessage("Sign in to unlock more profiles.");
            setLoginSheetVisible(true);
            return;
          }
        }

        const data = loggedIn
          ? await unlockProfile(profile.id)
          : await unlockGuestProfile(profile);

        if (data.profile) {
          setUnlockedProfiles((current) => ({
            ...current,
            [data.profile.id]: data.profile,
          }));
        }

        const nextCredits = Number(data?.credit?.credits);
        if (Number.isFinite(nextCredits)) {
          setCredits(nextCredits);
        } else {
          await loadCredits();
        }

        if (data.profile) {
          setConfirmRevealProfile(null);
          const durationMessage = unlockDurationMessage(data.unlock_expiry_hours);

          if (!loggedIn && requiresCreditUnlock(profile)) {
            const ids = await getGuestUnlockedIds();

            if (isGuestPreviewProfile(profile, ids)) {
              Toast.show({
                type: "success",
                text1: data.already_unlocked
                  ? "Profile already unlocked"
                  : "Profile revealed",
                text2:
                  !data.already_unlocked && cost > 0
                    ? `${cost} credit${cost === 1 ? "" : "s"} deducted.`
                    : undefined,
              });
              openProfile(data.profile);
            } else {
              if (!data.already_unlocked) {
                Toast.show({
                  type: "success",
                  text1: "Credits deducted",
                  text2:
                    cost > 0
                      ? `${cost} credit${cost === 1 ? "" : "s"} deducted. Sign in to view this profile.`
                      : "Sign in to view this profile.",
                });
              }
              setLoginSheetMessage(
                data.already_unlocked
                  ? "Sign in to view this profile."
                  : "Credits were deducted. Sign in to view this profile. Further unlocks need an account.",
              );
              setLoginSheetVisible(true);
            }
          } else if (data.already_unlocked) {
            Toast.show({
              type: "success",
              text1: "Profile already unlocked",
            });
            openProfile(data.profile);
          } else {
            const deducted =
              cost > 0
                ? `${cost} credit${cost === 1 ? "" : "s"} deducted.`
                : null;
            Toast.show({
              type: "success",
              text1: "Profile revealed",
              text2: [deducted, durationMessage].filter(Boolean).join(" ") || undefined,
            });
            openProfile(data.profile);
          }
        }
      } catch (error) {
        if (error?.code === "GUEST_UNLOCK_LIMIT") {
          setConfirmRevealProfile(null);
          setLoginSheetMessage("Sign in to unlock more profiles.");
          setLoginSheetVisible(true);
        } else {
          Toast.show({
            type: "error",
            text1: "Could not reveal profile",
            text2: getApiErrorMessage(error),
          });
        }
      } finally {
        setRevealingId(null);
      }
    },
    [loadCredits, loggedIn, openProfile],
  );

  const confirmReveal = useCallback(() => {
    if (!confirmRevealProfile || revealingId) return;
    void executeReveal(confirmRevealProfile);
  }, [confirmRevealProfile, executeReveal, revealingId]);

  const fetchProfiles = useCallback(
    async ({ nextPage = 1, append = false } = {}) => {
      const isFirstPage = nextPage === 1;

      if (!isFirstPage && isLoadingMoreRef.current) {
        return;
      }

      if (!isFirstPage) {
        isLoadingMoreRef.current = true;
      }
      const requestId = ++requestIdRef.current;
      setLoadError(null);
      let continueFreePage = false;

      try {
        const data = loggedIn
          ? await getLockedProfiles({
              category,
              city: listingCity?.trim() || undefined,
              sub_category,
              page: nextPage,
            })
          : await getGuestProfiles({
              category,
              sub_category,
              page: nextPage,
            });

        if (requestId !== requestIdRef.current) return;

        const nextProfiles = data.profiles ?? [];
        setProfiles((current) => {
          if (!append) return nextProfiles;

          const previousLength = current.length;
          const seen = new Set(current.map((profile) => profile.id));
          const merged = [...current];
          for (const profile of nextProfiles) {
            if (!seen.has(profile.id)) {
              merged.push(profile);
              seen.add(profile.id);
            }
          }

          if (merged.length > previousLength) {
            pendingCarouselStartRef.current = { startIndex: previousLength };
          } else {
            pendingCarouselStartRef.current = {
              startIndex: Math.max(0, previousLength - 1),
            };
          }

          return merged;
        });
        setPage(data.page ?? nextPage);
        setHasMore(Boolean(data.hasMore));
        const reportedCost = Number(data.loadMoreCredit);
        setLoadMoreCredit(
          Number.isFinite(reportedCost)
            ? reportedCost
            : data.hasMore
              ? 1
              : 0,
        );
        const unlockedPages = Number(data.unlocked_pages) || 1;
        const currentPage = Number(data.page) || nextPage;
        if (
          loggedIn &&
          data.hasMore &&
          reportedCost === 0 &&
          currentPage < unlockedPages
        ) {
          continueFreePage = true;
        }
        if (Number(data.unlock_expiry_hours) > 0) {
          setUnlockExpiryHours(Number(data.unlock_expiry_hours));
        }

        if (loggedIn) {
          const nextCredits = Number(data?.credit?.credits);
          if (Number.isFinite(nextCredits)) {
            setCredits(nextCredits);
          }
        } else if (append) {
          const nextCredits = await deductGuestCredits(
            Number(data.loadMoreCredit) || 1,
          );
          setCredits(nextCredits);
        }
      } catch (error) {
        if (requestId !== requestIdRef.current) return;

        const message = getApiErrorMessage(error, "Could not load bodyguards.");

        if (append) {
          pendingCarouselStartRef.current = null;
          Toast.show({
            type: "error",
            text1: "Could not load more",
            text2: message,
          });
        } else {
          setLoadError(message);
          setProfiles([]);
          setHasMore(false);
        }
      } finally {
        if (requestId !== requestIdRef.current) return;

        if (isFirstPage) {
          setHasLoadedOnce(true);
        } else {
          isLoadingMoreRef.current = false;
          setIsLoadingMore(false);
          setShowLoadMoreConfirm(false);
        }

        if (continueFreePage && requestId === requestIdRef.current) {
          void fetchProfiles({ nextPage: nextPage + 1, append: true });
        }
      }
    },
    [category, listingCity, loggedIn, sub_category],
  );

  useEffect(() => {
    listingCityInitializedRef.current = false;
    setHasLoadedOnce(false);
    // Drop the previous tab's profiles so the carousel never shows stale data.
    setProfiles([]);
    setHasMore(false);
    pendingCarouselStartRef.current = null;
    if (sessionReady && loggedIn) {
      void loadClientCity();
    }
  }, [category, loadClientCity, loggedIn, sessionReady, sub_category]);

  useEffect(() => {
    didApplyInitialCarouselIndex.current = false;
    setCarouselOriginReady(false);
    setCarouselIndex(0);
  }, [listingCity, isWideLayout]);

  useEffect(() => {
    if (!sessionReady) return;
    loadClientCity();
    prefetchRoute(router, PROFILE_PATH);
  }, [loadClientCity, router, sessionReady]);

  // Refresh credits and unlocked profiles (with the category) every time this
  // screen gains focus, so new unlocks show up without a manual reload.
  useFocusEffect(
    useCallback(() => {
      if (!sessionReady) return;
      loadCredits();
      loadUnlockedProfiles();
    }, [loadCredits, loadUnlockedProfiles, sessionReady]),
  );

  useEffect(() => {
    if (!sessionReady) {
      return;
    }

    if (loggedIn && !isProfileReady) {
      return;
    }

    didApplyInitialCarouselIndex.current = false;
    setCarouselOriginReady(false);
    fetchProfiles({ nextPage: 1, append: false });
  }, [
    category,
    sub_category,
    fetchProfiles,
    isProfileReady,
    listingCity,
    loggedIn,
    sessionReady,
  ]);

  const getInitialCarouselIndex = useCallback(
    (count) => {
      if (isWideLayout || count <= 1) return 0;
      return 1;
    },
    [isWideLayout],
  );

  useEffect(() => {
    if (profiles.length === 0 || didApplyInitialCarouselIndex.current) {
      return;
    }

    const targetIndex = getInitialCarouselIndex(profiles.length);
    setCarouselStartIndex(targetIndex);
    setCarouselIndex(targetIndex);
    didApplyInitialCarouselIndex.current = true;
    setCarouselOriginReady(true);
    // carouselOriginReady is included so the origin is re-applied after a
    // reset (e.g. sub-category switch) even when the profile count is unchanged.
  }, [getInitialCarouselIndex, profiles, carouselOriginReady]);

  useEffect(() => {
    const pending = pendingCarouselStartRef.current;
    if (!pending || isLoadingMore) {
      return;
    }

    pendingCarouselStartRef.current = null;
    setCarouselStartIndex(pending.startIndex);
    setCarouselIndex(pending.startIndex);
    setCarouselSession((session) => session + 1);
  }, [isLoadingMore, profiles]);

  const handleCarouselSnap = useCallback((index) => {
    setCarouselIndex(index);
  }, []);

  const openLoadMoreConfirm = useCallback(() => {
    if (!hasMore || isLoadingMore || isLoadingMoreRef.current) return;

    const cost = Number(loadMoreCredit) || 0;
    if (cost <= 0) {
      setIsLoadingMore(true);
      fetchProfiles({ nextPage: page + 1, append: true });
      return;
    }
    if (credits !== null && credits < cost) {
      Toast.show({
        type: "error",
        text1: "Insufficient credits",
        text2: "Buy more credits to load additional profiles.",
      });
      return;
    }

    setShowLoadMoreConfirm(true);
  }, [credits, fetchProfiles, hasMore, isLoadingMore, loadMoreCredit, page]);

  const closeLoadMoreConfirm = useCallback(() => {
    if (isLoadingMore) return;
    setShowLoadMoreConfirm(false);
  }, [isLoadingMore]);

  const confirmLoadMore = useCallback(() => {
    if (isLoadingMoreRef.current || !hasMore || isLoadingMore) return;

    setShowLoadMoreConfirm(false);
    setIsLoadingMore(true);
    fetchProfiles({ nextPage: page + 1, append: true });
  }, [fetchProfiles, hasMore, isLoadingMore, page]);

  const emptyState = !hasLoadedOnce ? (
    <View className="min-h-[240px] flex-1 items-center justify-center">
      <BubbleBufferLoader />
    </View>
  ) : (
    <View className="gap-2 pb-2">
      {showEmptyState ? (
        <View className="items-center rounded-2xl border border-white/10 bg-surface px-6 py-12">
          <Ionicons name="shield-outline" size={36} color="#9CA3AF" />
          <Text className="mt-4 text-center text-base font-semibold text-foreground">
            No bodyguards found
          </Text>
          <Text className="mt-2 text-center text-sm text-muted">
            Check back soon for new profiles in this category.
          </Text>
        </View>
      ) : null}

      {loadError ? (
        <View className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3">
          <Text className="text-sm text-red-300">{loadError}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => fetchProfiles({ nextPage: 1, append: false })}
            className="mt-2 self-start active:opacity-80"
          >
            <Text className="text-sm font-semibold text-primary">Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const confirmCreditCost = confirmRevealProfile?.credit ?? 0;
  const isConfirmingReveal =
    confirmRevealProfile !== null && revealingId === confirmRevealProfile.id;

  const showCarousel = profiles.length > 0 && !loadError;

  const loadMoreCarouselIndex = hasMore ? profiles.length : -1;
  const isOnLoadMoreSlide =
    loadMoreCarouselIndex >= 0 && carouselIndex === loadMoreCarouselIndex;

  const renderCard = useCallback(
    (item) => {
      if (item.id === LOAD_MORE_CAROUSEL_ID) {
        const cost = Number(loadMoreCredit) || 0;
        const insufficientCredits = cost > 0 && credits !== null && credits < cost;

        return (
          <BodyguardLoadMoreCarouselCard
            compact={!isWideLayout}
            loadMoreCredit={cost}
            isLoadingMore={isLoadingMore}
            insufficientCredits={insufficientCredits}
            onPress={openLoadMoreConfirm}
          />
        );
      }

      const isUnlocked = isBodyguardUnlockedForClient(item, unlockedProfiles);
      const cost = requiresCreditUnlock(item) ? (item.credit ?? 0) : 0;
      const insufficientCredits =
        !isUnlocked && credits !== null && credits < cost;
      const unlockedProfile = resolveUnlockedBodyguardProfile(
        item,
        unlockedProfiles,
      );

      return (
        <BodyguardListingCard
          fullScreen
          profile={item}
          locationLabel={locationLabel}
          isUnlocked={isUnlocked}
          unlockedProfile={unlockedProfile}
          isRevealing={revealingId === item.id}
          insufficientCredits={insufficientCredits}
          onReveal={() => openRevealConfirm(item)}
          onView={() => {
            const openUnlocked = () => {
              const unlocked = resolveUnlockedBodyguardProfile(
                item,
                unlockedProfiles,
              );
              if (unlocked) openProfile(unlocked);
            };

            if (!loggedIn && requiresCreditUnlock(item)) {
              void (async () => {
                const ids = await getGuestUnlockedIds();
                if (!isGuestPreviewProfile(item, ids)) {
                  setLoginSheetMessage("Sign in to view this profile.");
                  setLoginSheetVisible(true);
                  return;
                }
                openUnlocked();
              })();
              return;
            }

            openUnlocked();
          }}
        />
      );
    },
    [
      credits,
      isLoadingMore,
      isWideLayout,
      loadMoreCredit,
      locationLabel,
      openLoadMoreConfirm,
      loggedIn,
      openProfile,
      openRevealConfirm,
      revealingId,
      unlockedProfiles,
    ],
  );

  const handleSubcategorySelect = useCallback(
    (key) => {
      // Tapping a sub-category is what marks the swipe tutorial as seen.
      void markSwipeTutorialSeen();
      if (key === sub_category) return;
      router.setParams({ sub_category: key });
    },
    [router, sub_category],
  );

  const layoutProps = {
    showCarousel,
    emptyState,
    carouselData,
    renderCard,
    carouselListKey,
    carouselSession,
    carouselStartIndex,
    profilesLength: profiles.length,
  };

  const cityFilter = loggedIn ? (
    <BodyguardListingCityFilter
      selectedCity={listingCity}
      onSelectedCityChange={setListingCity}
      subCategory={sub_category}
      category={category}
    />
  ) : null;

  const listingBody = (
    <View
      className="min-h-0 flex-1"
      style={{
        backgroundColor: HOME_SHELL_BACKGROUND,
        // Compact only: top inset under the header. The profile index owns the
        // matching space above and below itself, so this does not pad the bottom again.
        ...(isWideLayout ? null : { paddingTop: COMPACT_PAGE_VERTICAL_PADDING }),
      }}
    >
      <BodyguardListingSubcategoryNav
        activeKey={sub_category}
        onSelect={handleSubcategorySelect}
        items={subcategoryTabs}
      />
      {/* Wide layout: filter above the cards. */}
      {isWideLayout ? cityFilter : null}
      {isWideLayout ? (
        <BodyguardListingWideLayout {...layoutProps} />
      ) : (
        <BodyguardListingCompactLayout
          {...layoutProps}
          subCategory={sub_category}
          carouselOriginReady={carouselOriginReady}
          isOnLoadMoreSlide={isOnLoadMoreSlide}
          onSnapToItem={handleCarouselSnap}
        />
      )}
      {/* Compact layout: filter below the cards. */}
      {isWideLayout ? null : cityFilter}
      {BufferOverlay}
    </View>
  );

  return (
    <>
      {isWideLayout ? (
        listingBody
      ) : (
        <ServiceTypePagePopupEnter>
          <SafeAreaView
            edges={["bottom"]}
            style={{
              flex: 1,
              minHeight: 0,
              backgroundColor: HOME_SHELL_BACKGROUND,
            }}
          >
            {listingBody}
          </SafeAreaView>
        </ServiceTypePagePopupEnter>
      )}

      <RevealBodyguardConfirmSheet
        visible={confirmRevealProfile !== null}
        creditCost={confirmCreditCost}
        creditsBalance={credits}
        isConfirming={isConfirmingReveal}
        unlockExpiryHours={loggedIn ? unlockExpiryHours : null}
        onConfirm={confirmReveal}
        onCancel={closeRevealConfirm}
      />

      <RevealBodyguardConfirmSheet
        visible={showLoadMoreConfirm}
        variant="loadMore"
        creditCost={Number(loadMoreCredit) || 1}
        creditsBalance={credits}
        isConfirming={isLoadingMore}
        onConfirm={confirmLoadMore}
        onCancel={closeLoadMoreConfirm}
      />

      <LoginRequiredSheet
        visible={loginSheetVisible}
        onClose={() => setLoginSheetVisible(false)}
        title="Sign in to view"
        message={loginSheetMessage}
        actionLabel="Sign in"
      />
    </>
  );
}
