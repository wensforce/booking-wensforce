import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking } from "react-native";
import { useSelector } from "react-redux";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
  selectRoleResolved,
} from "../../../store/slices/auth.slice";
import {
  getAdminBooking,
  getAdminBookings,
  getBookingById,
  getBookingInvoice,
  getBookingsForClient,
} from "../../../../api/booking.api";
import BookingsLayout from "../../../../components/bookings/BookingsLayout";
import ScreenContainer, {
  HOME_SHELL_BACKGROUND,
} from "../../../../components/layout/ScreenContainer";
import { useIsAdmin } from "../../../../hooks/useIsAdmin";
import { getApiErrorMessage } from "../../../../lib/apiError";
import {
  BOOKINGS_PAGE_SIZE,
  EMPTY_ADMIN_BOOKING_FILTERS,
  EMPTY_BOOKING_FILTERS,
  isAdminBookingFiltersActive,
  isBookingFiltersActive,
  toAdminBookingsListParams,
  toBookingsListParams,
} from "../../../../lib/bookingDisplay";
import {
  useCompactTabBarHeight,
  useIsWideAppLayout,
} from "../../../../lib/useIsWideAppLayout";

/**
 * @param {string|string[]|undefined} value
 * @returns {string}
 */
function readRouteBookingId(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].trim();
  return "";
}

/**
 * Client bookings — desktop table and compact cards, backed by GET /bookings/client.
 *
 * @returns {import("react").ReactElement}
 */
export default function BookingsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const routeBookingId = readRouteBookingId(params.bookingId);
  const isWideLayout = useIsWideAppLayout();
  const tabBarHeight = useCompactTabBarHeight();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const isAdmin = useIsAdmin();
  const [pageRows, setPageRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [draft, setDraft] = useState({ ...EMPTY_BOOKING_FILTERS });
  const [applied, setApplied] = useState({ ...EMPTY_BOOKING_FILTERS });
  const [page, setPage] = useState(1);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailMissing, setDetailMissing] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const bookingOwnerRef = useRef(clientId);
  bookingOwnerRef.current = clientId;

  useEffect(() => {
    const next =
      roleResolved && isAdmin
        ? { ...EMPTY_ADMIN_BOOKING_FILTERS }
        : { ...EMPTY_BOOKING_FILTERS };
    setDraft(next);
    setApplied(next);
    setPage(1);
    setPageRows([]);
    setSelectedBooking(null);
    setTotal(0);
  }, [clientId, isAdmin, roleResolved]);

  useEffect(() => {
    if (!sessionReady || !loggedIn || !roleResolved) return;

    if (!routeBookingId) {
      setDetailMissing(false);
      setDetailLoading(false);
      setSelectedBooking(null);
      return undefined;
    }

    const ownerAtStart = clientId;
    let cancelled = false;
    setDetailMissing(false);
    setSelectedBooking(null);
    setDetailLoading(true);

    (async () => {
      try {
        const data = isAdmin
          ? await getAdminBooking(routeBookingId)
          : await getBookingById(routeBookingId);
        if (cancelled) return;
        if (bookingOwnerRef.current !== ownerAtStart) return;
        const booking = data?.booking ?? null;
        if (!booking) {
          setSelectedBooking(null);
          setDetailMissing(true);
          return;
        }
        setSelectedBooking(booking);
        setDetailMissing(false);
      } catch {
        if (cancelled || bookingOwnerRef.current !== ownerAtStart) return;
        setSelectedBooking(null);
        setDetailMissing(true);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clientId, isAdmin, loggedIn, roleResolved, routeBookingId, sessionReady]);

  const loadBookings = useCallback(async () => {
    if (!sessionReady || (loggedIn && !roleResolved)) {
      setPageRows([]);
      setSelectedBooking(null);
      setTotal(0);
      return;
    }

    if (!loggedIn) {
      setPageRows([]);
      setTotal(0);
      setPageCount(1);
      setLoadError(null);
      setIsLoading(false);
      setSelectedBooking(null);
      return;
    }

    const ownerAtStart = clientId;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = isAdmin
        ? await getAdminBookings(
            toAdminBookingsListParams(applied, { page, limit: BOOKINGS_PAGE_SIZE }),
          )
        : await getBookingsForClient(
            toBookingsListParams(applied, { page, limit: BOOKINGS_PAGE_SIZE }),
          );
      if (bookingOwnerRef.current !== ownerAtStart) return;
      const bookings = Array.isArray(data?.bookings) ? data.bookings : [];
      const nextTotal = Number(data?.total) || 0;
      const nextPageCount = Math.max(1, Number(data?.pageCount) || 1);
      const nextPage = Math.max(1, Number(data?.page) || page);

      setPageRows(bookings);
      setTotal(nextTotal);
      setPageCount(nextPageCount);
      if (nextPage !== page) setPage(nextPage);
    } catch (error) {
      if (bookingOwnerRef.current !== ownerAtStart) return;
      setPageRows([]);
      setTotal(0);
      setPageCount(1);
      setLoadError(getApiErrorMessage(error, "Could not load bookings."));
    } finally {
      setIsLoading(false);
    }
  }, [applied, clientId, isAdmin, loggedIn, page, roleResolved, sessionReady]);

  useFocusEffect(
    useCallback(() => {
      void loadBookings();
    }, [loadBookings]),
  );

  const handleApplyFilters = useCallback(() => {
    setApplied({ ...draft });
    setPage(1);
  }, [draft]);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
  }, []);

  const filtersActive = isAdmin
    ? isAdminBookingFiltersActive(applied)
    : isBookingFiltersActive(applied);

  const handleSelectBooking = useCallback(
    (booking) => {
      if (!booking?.id) {
        setSelectedBooking(null);
        setDetailMissing(false);
        setDetailLoading(false);
        router.setParams({ bookingId: "" });
        return;
      }
      router.setParams({ bookingId: booking.id });
    },
    [router],
  );

  const handleDownloadInvoice = useCallback(async (booking) => {
    if (!booking?.id) return;
    try {
      const data = await getBookingInvoice(booking.id);
      if (!data?.url) {
        Alert.alert("Invoice", "Invoice is not ready for this booking.");
        return;
      }
      await Linking.openURL(data.url);
    } catch (error) {
      Alert.alert("Invoice", getApiErrorMessage(error, "Could not download the invoice."));
    }
  }, []);

  return (
    <ScreenContainer
      fullWidth={isWideLayout}
      compactPage={!isWideLayout}
      shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : "#FFFFFF"}
      className={isWideLayout ? "pb-0 pt-4" : "pb-0 pt-3"}
      innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
    >
      <BookingsLayout
        compact={!isWideLayout}
        isLoading={isLoading}
        loadError={loadError}
        onRetry={() => void loadBookings()}
        draft={draft}
        onDraftChange={setDraft}
        onApplyFilters={handleApplyFilters}
        pageRows={pageRows}
        hasAnyBookings={total > 0 || filtersActive}
        total={total}
        page={page}
        pageCount={pageCount}
        onPageChange={handlePageChange}
        selectedBooking={selectedBooking}
        detailMissing={detailMissing}
        detailLoading={detailLoading}
        onSelectBooking={(booking) => void handleSelectBooking(booking)}
        isLoggedIn={loggedIn}
        isAdmin={isAdmin}
        onDownloadInvoice={(booking) => void handleDownloadInvoice(booking)}
      />
    </ScreenContainer>
  );
}
