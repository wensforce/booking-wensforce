import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "../../lib/keyboardFieldScroll";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import LoginRequiredPrompt from "../auth/LoginRequiredPrompt";
import { BOOKINGS_PAGE_SIZE, CARD_SHADOW } from "../../lib/bookingDisplay";
import BookingDetailsModal from "./BookingDetailsModal";
import BookingMobileCard from "./BookingMobileCard";
import BookingsFilters from "./BookingsFilters";
import BookingsPageHeader from "./BookingsPageHeader";
import BookingsPagination from "./BookingsPagination";
import BookingsWideTable from "./BookingsWideTable";

/**
 * @param {object} props
 * @param {boolean} props.compact
 * @param {boolean} props.isLoading
 * @param {string|null} props.loadError
 * @param {() => void} props.onRetry
 * @param {object} props.draft
 * @param {(next: object) => void} props.onDraftChange
 * @param {() => void} props.onApplyFilters
 * @param {object[]} props.pageRows
 * @param {boolean} props.hasAnyBookings
 * @param {number} props.total
 * @param {number} props.page
 * @param {number} props.pageCount
 * @param {(page: number) => void} props.onPageChange
 * @param {object|null} props.selectedBooking
 * @param {boolean} [props.detailMissing]
 * @param {boolean} [props.detailLoading]
 * @param {(booking: object|null) => void} props.onSelectBooking
 * @param {boolean} [props.isLoggedIn]
 * @param {boolean} [props.isAdmin]
 * @param {(booking: object) => void} [props.onDownloadInvoice]
 * @returns {import("react").ReactElement}
 */
export default function BookingsLayout({
  compact,
  isLoading,
  loadError,
  onRetry,
  draft,
  onDraftChange,
  onApplyFilters,
  pageRows,
  hasAnyBookings,
  total,
  page,
  pageCount,
  onPageChange,
  selectedBooking,
  detailMissing = false,
  detailLoading = false,
  onSelectBooking,
  isLoggedIn = false,
  isAdmin = false,
  onDownloadInvoice,
}) {
  const empty = !isLoading && !loadError && !hasAnyBookings;
  const noMatches = !isLoading && !loadError && hasAnyBookings && total === 0;
  const cardRadius = compact ? "rounded-[22px]" : "rounded-[28px]";

  return (
    <View className="min-h-0 min-w-0 w-full flex-1">
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName={compact ? "gap-5 pb-10" : "gap-6 pb-12"}
      >
        <BookingsPageHeader compact={compact} isAdmin={isAdmin} />

        {!isLoggedIn ? (
          <View className={`bg-white ${cardRadius}`} style={CARD_SHADOW}>
            <LoginRequiredPrompt
              compact={compact}
              title="Sign in to view bookings"
              message="Your reservations and payment status appear here after you sign in."
            />
          </View>
        ) : null}

        {isLoggedIn ? (
          <BookingsFilters
            compact={compact}
            draft={draft}
            onDraftChange={onDraftChange}
            onApply={onApplyFilters}
            isAdmin={isAdmin}
          />
        ) : null}

        {isLoggedIn && isLoading ? (
          <View className={`items-center bg-white py-16 ${cardRadius}`} style={CARD_SHADOW}>
            <BubbleBufferLoader />
            <Text className="mt-3 text-sm text-neutral-400">Loading bookings…</Text>
          </View>
        ) : null}

        {isLoggedIn && loadError ? (
          <View className={`items-center bg-white px-6 py-10 ${cardRadius}`} style={CARD_SHADOW}>
            <Text className="text-center text-sm text-neutral-500">{loadError}</Text>
            <Pressable onPress={onRetry} className="mt-4 self-center active:opacity-80">
              <Text className="text-sm font-semibold text-neutral-900">Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoggedIn && empty ? (
          <View className={`items-center bg-white px-6 py-12 ${cardRadius}`} style={CARD_SHADOW}>
            <View className="h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
              <Ionicons name="calendar-outline" size={28} color="#171717" />
            </View>
            <Text className="mt-4 text-base font-bold text-neutral-900">
              {isAdmin ? "No bookings found" : "No bookings yet"}
            </Text>
            <Text className="mt-2 text-center text-sm text-neutral-400">
              {isAdmin
                ? "Reservations appear here after a client checks out."
                : "Book a provider from their profile to see reservations here."}
            </Text>
          </View>
        ) : null}

        {isLoggedIn && noMatches ? (
          <View className={`items-center bg-white px-6 py-10 ${cardRadius}`} style={CARD_SHADOW}>
            <Text className="text-sm text-neutral-400">
              No bookings match these filters.
            </Text>
          </View>
        ) : null}

        {isLoggedIn && !isLoading && !loadError && total > 0 ? (
          compact ? (
            <View className="gap-2.5 px-0.5">
              {pageRows.map((booking) => (
                <BookingMobileCard
                  key={booking.id}
                  booking={booking}
                  isAdmin={isAdmin}
                  onViewDetails={() => onSelectBooking(booking)}
                  onDownloadInvoice={onDownloadInvoice}
                />
              ))}
            </View>
          ) : (
            <BookingsWideTable
              bookings={pageRows}
              onViewDetails={onSelectBooking}
              onDownloadInvoice={onDownloadInvoice}
              isAdmin={isAdmin}
            />
          )
        ) : null}

        {isLoggedIn && !isLoading && !loadError ? (
          <BookingsPagination
            compact={compact}
            page={page}
            pageCount={pageCount}
            total={total}
            pageSize={BOOKINGS_PAGE_SIZE}
            onPageChange={onPageChange}
          />
        ) : null}
      </KeyboardAwareScrollView>

      <BookingDetailsModal
        booking={detailMissing ? null : selectedBooking}
        isAdmin={isAdmin}
        missing={detailMissing}
        loading={detailLoading}
        onDownloadInvoice={onDownloadInvoice}
        onClose={() => onSelectBooking(null)}
      />
    </View>
  );
}
