import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, View } from "react-native";
import BubbleBufferLoader from "../layout/BubbleBufferLoader";
import LoginRequiredPrompt from "../auth/LoginRequiredPrompt";
import CreditHistoryItem from "./CreditHistoryItem";
import CreditPackageCard from "./CreditPackageCard";

const CARD_SHADOW = {
  shadowColor: "#0B0B0B",
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

/**
 * @param {boolean} compact
 * @returns {import("react-native").ViewStyle}
 */
function cardSurfaceStyle(compact) {
  return compact
    ? {
        ...CARD_SHADOW,
        marginHorizontal: 2,
      }
    : CARD_SHADOW;
}

/**
 * Credits dashboard — compact (phone / iPad) or wide (desktop) card layout.
 *
 * @param {object} props
 * @param {boolean} [props.compact=false]
 * @returns {import("react").ReactElement}
 */
export default function CreditsWideLayout({
  compact = false,
  credits,
  loadError,
  isLoading,
  isBalanceRefreshing,
  lastUpdatedLabel,
  onRefreshBalance,
  unitPriceLabel,
  priceError,
  packages = [],
  firstPurchase = false,
  purchasingCredits = null,
  canPurchase,
  isPurchasing,
  onBuyPackage,
  history,
  historyError,
  isHistoryRefreshing,
  onRefreshHistory,
  historyPage = 1,
  historyPageSize = 10,
  historyTotal = 0,
  historyHasMore = false,
  onHistoryPageChange,
  isLoggedIn = false,
}) {
  const pageCount = Math.max(1, Math.ceil(historyTotal / historyPageSize) || 1);
  const canGoPrev = historyPage > 1 && !isHistoryRefreshing;
  const canGoNext = historyHasMore && !isHistoryRefreshing;
  const showPager = isLoggedIn && historyTotal > historyPageSize;
  const cardRadius = compact ? "rounded-[22px]" : "rounded-[28px]";
  const cardPad = compact ? "px-4 py-4" : "px-6 py-5";

  const buyCard = (
    <View
      className={`bg-white ${cardRadius} ${cardPad}`}
      style={cardSurfaceStyle(compact)}
    >
      <Text className={`font-bold text-neutral-900 ${compact ? "text-base" : "text-lg"}`}>
        Buy Credits
      </Text>
      <Text className="mt-1 text-sm text-neutral-400">
        {firstPurchase
          ? "10% off every pack on your first credit purchase."
          : "Choose a pack. The 100-credit pack is the better price."}
      </Text>

      {!canPurchase && !isLoading ? (
        <Text className="mt-4 text-sm text-neutral-500">
          {priceError ?? loadError ?? "Credit purchase is unavailable right now."}
        </Text>
      ) : (
        <View className={compact ? "mt-4 gap-2.5" : "mt-5 flex-row items-stretch gap-2"}>
          {packages.map((pkg) => (
            <CreditPackageCard
              key={pkg.credits}
              compact={compact}
              credits={pkg.credits}
              price={pkg.priceLabel}
              comparePrice={pkg.comparePriceLabel}
              discountLabel={pkg.discountLabel}
              perCredit={pkg.perCreditLabel}
              bestValue={pkg.role === "best"}
              loading={isPurchasing && purchasingCredits === pkg.credits}
              disabled={!canPurchase || (isPurchasing && purchasingCredits !== pkg.credits)}
              onBuy={() => onBuyPackage(pkg)}
            />
          ))}
        </View>
      )}
    </View>
  );

  const balanceCard = (
    <View
      className={`bg-[#111111] ${cardRadius} ${cardPad} ${
        compact ? "overflow-visible" : "overflow-hidden"
      }`}
      style={cardSurfaceStyle(compact)}
    >
      <View className="flex-row items-center">
        <View
          className={`items-center justify-center rounded-full border border-[#F5B400]/50 bg-[#F5B400]/10 ${
            compact ? "h-10 w-10" : "h-12 w-12"
          }`}
        >
          <Ionicons name="wallet-outline" size={compact ? 18 : 22} color="#F5B400" />
        </View>

        <View className="ml-3 min-w-0 flex-1">
          <Text className="text-xs font-medium text-neutral-400">
            Available Balance
          </Text>
          {isLoading ? (
            <View className="mt-2 self-start">
              <BubbleBufferLoader />
            </View>
          ) : loadError ? (
            <View className="mt-1 gap-1">
              <Text className="text-sm text-neutral-400">{loadError}</Text>
              <Pressable onPress={onRefreshBalance} className="self-start active:opacity-80">
                <Text className="text-sm font-semibold text-[#F5B400]">Try again</Text>
              </Pressable>
            </View>
          ) : (
            <Text
              className={`mt-0.5 font-bold text-white ${compact ? "text-xl" : "text-[28px]"}`}
            >
              {credits} Credits
            </Text>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh credit balance"
          disabled={isLoading || isBalanceRefreshing}
          onPress={onRefreshBalance}
          className={`active:opacity-80 ${isLoading || isBalanceRefreshing ? "opacity-50" : ""}`}
        >
          {compact ? (
            isBalanceRefreshing ? (
              <BubbleBufferLoader />
            ) : (
              <Ionicons name="refresh" size={18} color="#F5B400" />
            )
          ) : (
            <View className="flex-row items-center gap-1.5">
              {isBalanceRefreshing ? (
                <BubbleBufferLoader />
              ) : (
                <Ionicons name="refresh" size={16} color="#F5B400" />
              )}
              <Text className="text-xs text-neutral-400">
                Last updated: {lastUpdatedLabel}
              </Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );

  const priceCard = (
    <View
      className={`relative bg-white ${cardRadius} ${cardPad} ${
        compact ? "overflow-visible" : "overflow-hidden"
      }`}
      style={cardSurfaceStyle(compact)}
    >
      {!compact ? <PriceWaveDecor /> : null}
      <View className="z-10 flex-row items-center gap-3">
        <View
          className={`items-center justify-center rounded-full bg-amber-50 ${
            compact ? "h-9 w-9" : "h-11 w-11"
          }`}
        >
          <Ionicons name="pricetag" size={compact ? 16 : 18} color="#D4A017" />
        </View>
        <View
          className={
            compact
              ? "min-w-0 flex-1 flex-row items-center justify-between"
              : "min-w-0 flex-1"
          }
        >
          <Text className="text-xs font-medium text-neutral-400">
            Price per Credit
          </Text>
          {isLoading ? (
            <View className={compact ? "" : "mt-1 self-start"}>
              <BubbleBufferLoader />
            </View>
          ) : priceError ? (
            <Text className={`text-sm text-neutral-500 ${compact ? "" : "mt-0.5"}`}>
              {priceError}
            </Text>
          ) : (
            <Text
              className={`font-bold text-neutral-900 ${
                compact ? "text-xl" : "mt-0.5 text-[26px]"
              }`}
            >
              {unitPriceLabel}
            </Text>
          )}
        </View>
      </View>
    </View>
  );

  const historyHeader = (
    <View className="mb-1 flex-row items-center justify-between">
      <Text className={`font-bold text-neutral-900 ${compact ? "text-base" : "text-lg"}`}>
        Credit History
      </Text>
      {isLoggedIn ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh credit history"
          disabled={isHistoryRefreshing}
          onPress={onRefreshHistory}
          className={`flex-row items-center gap-1 active:opacity-70 ${
            isHistoryRefreshing ? "opacity-50" : ""
          }`}
        >
          <Text className="text-sm font-medium text-neutral-400">Refresh</Text>
          <Ionicons name="refresh" size={14} color="#A3A3A3" />
        </Pressable>
      ) : null}
    </View>
  );

  const historyBody = (() => {
    if (!isLoggedIn) {
      return (
        <LoginRequiredPrompt
          compact={compact}
          title="Sign in to view history"
          message="Your credit purchases, unlocks, and browse activity appear here after you sign in."
        />
      );
    }

    if (isLoading || (isHistoryRefreshing && history.length === 0)) {
      return (
        <View className="my-6 self-center">
          <BubbleBufferLoader />
        </View>
      );
    }

    if (historyError) {
      return (
        <View className="gap-2 py-4">
          <Text className="text-sm text-neutral-500">{historyError}</Text>
          <Pressable onPress={onRefreshHistory} className="self-start active:opacity-80">
            <Text className="text-sm font-semibold text-[#D4A017]">Try again</Text>
          </Pressable>
        </View>
      );
    }

    if (history.length === 0) {
      return (
        <Text className="py-6 text-center text-sm text-neutral-400">
          No credit activity yet.
        </Text>
      );
    }

    return history.map((item, index) => (
      <View key={item.id}>
        {index > 0 ? <View className="h-px bg-neutral-100" /> : null}
        <CreditHistoryItem
          icon={item.icon}
          title={item.title}
          date={item.date}
          time={item.time}
          timestamp={item.timestamp}
          amount={item.amount}
          type={item.type}
        />
      </View>
    ));
  })();

  const historyPager = showPager ? (
    <View className="mt-3 flex-row items-center justify-between">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous credit history page"
        disabled={!canGoPrev}
        onPress={() => onHistoryPageChange?.(historyPage - 1)}
        className={`flex-row items-center gap-1 py-1 active:opacity-70 ${
          canGoPrev ? "" : "opacity-40"
        }`}
      >
        <Ionicons name="chevron-back" size={16} color="#525252" />
        <Text className="text-sm font-medium text-neutral-600">Prev</Text>
      </Pressable>
      <Text className="text-sm text-neutral-400">
        Page {historyPage} of {pageCount}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next credit history page"
        disabled={!canGoNext}
        onPress={() => onHistoryPageChange?.(historyPage + 1)}
        className={`flex-row items-center gap-1 py-1 active:opacity-70 ${
          canGoNext ? "" : "opacity-40"
        }`}
      >
        <Text className="text-sm font-medium text-neutral-600">Next</Text>
        <Ionicons name="chevron-forward" size={16} color="#525252" />
      </Pressable>
    </View>
  ) : null;

  if (!compact) {
    return (
      <View
        style={{
          flex: 1,
          minHeight: 0,
          flexDirection: "row",
          alignItems: "stretch",
          gap: 16,
          paddingTop: 8,
          paddingBottom: 24,
        }}
      >
        <ScrollView
          style={{ flex: 1, minWidth: 0 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 16, paddingBottom: 8 }}
        >
          {balanceCard}
          {priceCard}
          {buyCard}
        </ScrollView>

        <View
          className={`bg-white ${cardRadius} ${cardPad}`}
          style={{
            ...CARD_SHADOW,
            flex: 1,
            minWidth: 0,
            minHeight: 0,
          }}
        >
          {historyHeader}
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 8 }}
          >
            {historyBody}
          </ScrollView>
          {historyPager}
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      className="min-w-0 flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerClassName="gap-3 pb-8 pt-1"
      contentContainerStyle={{ paddingHorizontal: 6 }}
    >
      {balanceCard}
      {priceCard}
      {buyCard}
      <View
        className={`bg-white ${cardRadius} ${cardPad}`}
        style={cardSurfaceStyle(compact)}
      >
        {historyHeader}
        {historyBody}
        {historyPager}
      </View>
    </ScrollView>
  );
}

function PriceWaveDecor() {
  return (
    <View
      pointerEvents="none"
      className="absolute bottom-0 right-0 top-0 w-44 overflow-hidden"
    >
      <View className="absolute -right-10 -top-8 h-36 w-36 rounded-full border-[10px] border-amber-100" />
      <View className="absolute -right-4 top-6 h-28 w-28 rounded-full border-[8px] border-amber-50" />
      <View className="absolute -bottom-10 right-6 h-24 w-24 rounded-full border-[8px] border-yellow-50" />
    </View>
  );
}
