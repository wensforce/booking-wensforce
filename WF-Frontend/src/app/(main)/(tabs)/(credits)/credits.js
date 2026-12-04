import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useIsAdmin } from "../../../../hooks/useIsAdmin";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
  selectClientId,
  selectRoleResolved,
} from "../../../store/slices/auth.slice";
import { restoreAuthSession } from "../../../../lib/restoreAuthSession";
import {
  createCreditPurchase,
  verifyCreditPurchasePayment,
} from "../../../../api/credit.api";
import {
  getCreditHistory,
  getCreditPackages,
  getCreditUnitPrice,
  getCredits,
} from "../../../../api/client.api";
import { ensureGuestCredits } from "../../../../utils/storage";
import CashfreeCheckoutModal from "../../../../components/booking/CashfreeCheckoutModal";
import CreditsWideLayout from "../../../../components/credits/CreditsWideLayout";
import LoginRequiredSheet from "../../../../components/auth/LoginRequiredSheet";
import PurchaseCreditsConfirmSheet from "../../../../components/credits/PurchaseCreditsConfirmSheet";
import ScreenContainer, {
  HOME_SHELL_BACKGROUND,
} from "../../../../components/layout/ScreenContainer";
import { getApiErrorMessage } from "../../../../lib/apiError";
import { formatCreditHistoryDate } from "../../../../lib/formatCreditHistoryDate";
import { shouldOpenWebCashfreeCheckout } from "../../../../lib/openCashfreeCheckout";
import Toast from "../../../../lib/toast";
import {
  useCompactTabBarHeight,
  useIsWideAppLayout,
} from "../../../../lib/useIsWideAppLayout";

const HISTORY_PAGE_SIZE = 10;

/** @type {Record<string, string>} */
const CREDIT_PRODUCT_LABELS = {
  wallet: "Wallet",
  bodyguard: "Bodyguard",
  car: "Car",
  security_guard: "Security Guard",
};

/**
 * @param {number} priceInr
 * @returns {string}
 */
function formatCreditUnitPriceInr(priceInr) {
  return priceInr.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

/**
 * @param {Array<{ credits: number; role: string; list_price_inr: number; first_price_inr: number }>} catalog
 * @param {boolean} firstPurchase
 */
function mapPackageCards(catalog, firstPurchase) {
  return catalog.map((pkg) => {
    const payInr = firstPurchase ? pkg.first_price_inr : pkg.list_price_inr;
    const perCredit = payInr / pkg.credits;
    return {
      credits: pkg.credits,
      role: pkg.role,
      priceInr: payInr,
      priceLabel: formatCreditUnitPriceInr(payInr),
      comparePriceLabel: firstPurchase
        ? formatCreditUnitPriceInr(pkg.list_price_inr)
        : null,
      discountLabel: firstPurchase ? "10% OFF" : null,
      perCreditLabel: `${formatCreditUnitPriceInr(perCredit)} / credit`,
    };
  });
}

/**
 * @param {{ id: string; credits: number; type: string; product: string; created_at: string }} row
 * @returns {{ id: string; icon: keyof typeof Ionicons.glyphMap; title: string; date: string; time: string; timestamp: string; amount: string; type: "credit"|"debit" }}
 */
function mapCreditHistoryRow(row) {
  const isCredit = row.type === "credit_purchase";
  const type = isCredit ? "credit" : "debit";
  const absCredits = Math.abs(Number(row.credits)) || 0;
  const creditWord = absCredits === 1 ? "Credit" : "Credits";
  const amount = isCredit
    ? `+${absCredits} ${creditWord}`
    : `-${absCredits} ${creditWord}`;

  const productLabel = CREDIT_PRODUCT_LABELS[row.product] ?? row.product;

  /** @type {keyof typeof Ionicons.glyphMap} */
  let icon = "wallet-outline";
  let title = "Credit activity";

  switch (row.type) {
    case "credit_purchase":
      icon = "bag-handle-outline";
      title = `Purchased ${absCredits} ${creditWord}`;
      break;
    case "profile_unlock":
      icon = "lock-open-outline";
      title = `Profile unlock · ${productLabel}`;
      break;
    case "browse_pagination":
      icon = "grid-outline";
      title = `Browse pagination · ${productLabel}`;
      break;
    default:
      break;
  }

  const { date, time, combined } = formatCreditHistoryDate(
    row.created_at ?? /** @type {{ createdAt?: string }} */ (row).createdAt,
  );

  return {
    id: row.id,
    icon,
    title,
    date,
    time,
    timestamp: combined,
    amount,
    type,
  };
}

/**
 * @param {{ history?: unknown; page?: unknown; total?: unknown; hasMore?: unknown }} data
 * @returns {{ rows: ReturnType<typeof mapCreditHistoryRow>[]; page: number; total: number; hasMore: boolean }}
 */
function parseHistoryPage(data) {
  const rows = Array.isArray(data?.history)
    ? data.history.map(mapCreditHistoryRow)
    : [];

  return {
    rows,
    page: Number(data?.page) || 1,
    total: Number(data?.total) || rows.length,
    hasMore: Boolean(data?.hasMore),
  };
}

/**
 * Native credits dashboard — balance, unit price, and credit history.
 *
 * @returns {import("react").ReactElement}
 */
export default function CreditsScreen() {
  const isWideLayout = useIsWideAppLayout();
  const tabBarHeight = useCompactTabBarHeight();
  const loggedIn = useSelector(selectIsLoggedIn);
  const clientId = useSelector(selectClientId);
  const sessionReady = useSelector(selectIsAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const isAdmin = useIsAdmin();
  const [credits, setCredits] = useState(null);
  const [unitPriceInr, setUnitPriceInr] = useState(null);
  const [unitPriceLabel, setUnitPriceLabel] = useState(null);
  /** @type {[ReturnType<typeof mapCreditHistoryRow>[], import("react").Dispatch<import("react").SetStateAction<ReturnType<typeof mapCreditHistoryRow>[]>>]} */
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const [priceError, setPriceError] = useState(null);
  const [catalogPackages, setCatalogPackages] = useState([]);
  const [firstPurchase, setFirstPurchase] = useState(false);
  /** @type {[null | ReturnType<typeof mapPackageCards>[number], Function]} */
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);
  const [isHistoryRefreshing, setIsHistoryRefreshing] = useState(false);
  const [isBalanceRefreshing, setIsBalanceRefreshing] = useState(false);
  /** @type {[null | { paymentSessionId: string; orderId: string; environment: "sandbox"|"production" }, import("react").Dispatch<import("react").SetStateAction<null | { paymentSessionId: string; orderId: string; environment: "sandbox"|"production" }>>]} */
  const [webCheckout, setWebCheckout] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);

  const creditOwnerRef = useRef(clientId);
  const creditRequestOwnerRef = useRef(clientId);
  creditRequestOwnerRef.current = clientId;

  const loadCreditsScreen = useCallback(async () => {
    if (creditOwnerRef.current !== clientId) {
      creditOwnerRef.current = clientId;
      setCredits(null);
      setHistory([]);
      setHistoryPage(1);
      setHistoryTotal(0);
      setHistoryHasMore(false);
      setLoadError(null);
      setHistoryError(null);
    }

    if (!sessionReady || (loggedIn && !roleResolved)) {
      return;
    }

    if (isAdmin) {
      setIsLoading(false);
      return;
    }

    const ownerAtStart = clientId;
    setIsLoading(true);
    setLoadError(null);
    setHistoryError(null);
    setPriceError(null);

    try {
      const [balanceResult, priceResult, packageResult] = await Promise.allSettled([
        loggedIn ? getCredits() : ensureGuestCredits().then((credits) => ({
          credit: { client_id: null, credits, first_purchase: true },
        })),
        getCreditUnitPrice(),
        getCreditPackages(),
      ]);

      /** @type {PromiseSettledResult<Awaited<ReturnType<typeof getCreditHistory>>>} */
      let historyResult = { status: "fulfilled", value: { history: [] } };
      if (loggedIn) {
        historyResult = await getCreditHistory({ page: 1, pageSize: HISTORY_PAGE_SIZE })
          .then((value) => ({ status: "fulfilled", value }))
          .catch((reason) => ({ status: "rejected", reason }));
      } else {
        setHistory([]);
        setHistoryPage(1);
        setHistoryTotal(0);
        setHistoryHasMore(false);
        setHistoryError(null);
      }

      if (creditRequestOwnerRef.current !== ownerAtStart) return;

      if (balanceResult.status === "fulfilled") {
        const amount = Number(balanceResult.value?.credit?.credits);
        if (!Number.isFinite(amount)) {
          setLoadError("Invalid credit balance received from server.");
          setCredits(null);
        } else {
          setCredits(amount);
          setLastUpdatedAt(new Date());
          setFirstPurchase(balanceResult.value?.credit?.first_purchase === true);
        }
      } else {
        setLoadError(
          getApiErrorMessage(balanceResult.reason, "Could not load your credits."),
        );
        setCredits(null);
      }

      if (historyResult.status === "fulfilled") {
        const parsed = parseHistoryPage(historyResult.value);
        setHistory(parsed.rows);
        setHistoryPage(parsed.page);
        setHistoryTotal(parsed.total);
        setHistoryHasMore(parsed.hasMore);
      } else {
        setHistoryError(
          getApiErrorMessage(historyResult.reason, "Could not load credit history."),
        );
        setHistory([]);
        setHistoryPage(1);
        setHistoryTotal(0);
        setHistoryHasMore(false);
      }

      if (priceResult.status === "fulfilled") {
        const priceInr = Number(priceResult.value?.price_inr);
        if (!Number.isFinite(priceInr) || priceInr <= 0) {
          setPriceError("Credit price is unavailable.");
          setUnitPriceInr(null);
          setUnitPriceLabel(null);
        } else {
          setUnitPriceInr(priceInr);
          setUnitPriceLabel(formatCreditUnitPriceInr(priceInr));
        }
      } else {
        setPriceError(
          getApiErrorMessage(priceResult.reason, "Could not load credit price."),
        );
        setUnitPriceInr(null);
        setUnitPriceLabel(null);
      }

      if (packageResult.status === "fulfilled") {
        const packs = packageResult.value?.packages;
        setCatalogPackages(Array.isArray(packs) ? packs : []);
        if (!Array.isArray(packs) || packs.length === 0) {
          setPriceError("Credit packs are unavailable.");
        }
      } else {
        setCatalogPackages([]);
        setPriceError(
          getApiErrorMessage(packageResult.reason, "Could not load credit packs."),
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [clientId, isAdmin, loggedIn, roleResolved, sessionReady]);

  useEffect(() => {
    loadCreditsScreen();
  }, [loadCreditsScreen]);

  const loadCreditHistory = useCallback(async (page = 1) => {
    if (!loggedIn) {
      setHistory([]);
      setHistoryPage(1);
      setHistoryTotal(0);
      setHistoryHasMore(false);
      setHistoryError(null);
      return;
    }

    const ownerAtStart = clientId;
    const nextPage = Math.max(1, Number(page) || 1);
    setIsHistoryRefreshing(true);
    setHistoryError(null);

    try {
      const historyData = await getCreditHistory({
        page: nextPage,
        pageSize: HISTORY_PAGE_SIZE,
      });
      if (creditRequestOwnerRef.current !== ownerAtStart) return;
      const parsed = parseHistoryPage(historyData);
      setHistory(parsed.rows);
      setHistoryPage(parsed.page);
      setHistoryTotal(parsed.total);
      setHistoryHasMore(parsed.hasMore);
    } catch (error) {
      setHistoryError(
        getApiErrorMessage(error, "Could not load credit history."),
      );
    } finally {
      setIsHistoryRefreshing(false);
    }
  }, [clientId, loggedIn]);

  const loadCreditBalance = useCallback(async () => {
    setIsBalanceRefreshing(true);
    setLoadError(null);

    try {
      if (loggedIn) {
        const wallet = await getCredits();
        const amount = Number(wallet?.credit?.credits);
        if (!Number.isFinite(amount)) {
          setLoadError("Invalid credit balance received from server.");
          setCredits(null);
        } else {
          setCredits(amount);
          setLastUpdatedAt(new Date());
          setFirstPurchase(wallet?.credit?.first_purchase === true);
        }
      } else {
        const amount = await ensureGuestCredits();
        if (!Number.isFinite(amount)) {
          setLoadError("Could not load guest credits.");
          setCredits(null);
        } else {
          setCredits(amount);
          setLastUpdatedAt(new Date());
        }
      }
    } catch (error) {
      setLoadError(getApiErrorMessage(error, "Could not load your credits."));
      setCredits(null);
    } finally {
      setIsBalanceRefreshing(false);
    }
  }, [loggedIn]);

  const handleOpenPurchaseConfirm = useCallback(async (pkg) => {
    if (!unitPriceInr || isPurchasing || loadError || !pkg) return;

    let priced = pkg;
    if (!loggedIn) {
      const restored = await restoreAuthSession();
      if (!restored) {
        setLoginSheetVisible(true);
        return;
      }

      const wallet = await getCredits();
      const isFirst = wallet?.credit?.first_purchase === true;
      setFirstPurchase(isFirst);
      priced =
        mapPackageCards(catalogPackages, isFirst).find(
          (item) => item.credits === pkg.credits,
        ) ?? pkg;
    }

    setSelectedPackage(priced);
    setIsConfirmVisible(true);
  }, [loggedIn, unitPriceInr, isPurchasing, loadError, catalogPackages]);

  const handleClosePurchaseConfirm = useCallback(() => {
    if (!isPurchasing) setIsConfirmVisible(false);
  }, [isPurchasing]);

  const refreshWalletAndHistory = useCallback(async () => {
    try {
      if (loggedIn) {
        const wallet = await getCredits();
        const balance = Number(wallet?.credit?.credits);
        if (Number.isFinite(balance)) {
          setCredits(balance);
          setLastUpdatedAt(new Date());
        }
        setFirstPurchase(wallet?.credit?.first_purchase === true);
      } else {
        const balance = await ensureGuestCredits();
        if (Number.isFinite(balance)) {
          setCredits(balance);
          setLastUpdatedAt(new Date());
        }
      }
    } catch (balanceError) {
      setLoadError(getApiErrorMessage(balanceError, "Could not load your credits."));
    }

    if (!loggedIn) {
      setHistory([]);
      setHistoryPage(1);
      setHistoryTotal(0);
      setHistoryHasMore(false);
      setHistoryError(null);
      return;
    }

    try {
      const historyData = await getCreditHistory({
        page: 1,
        pageSize: HISTORY_PAGE_SIZE,
      });
      const parsed = parseHistoryPage(historyData);
      setHistory(parsed.rows);
      setHistoryPage(parsed.page);
      setHistoryTotal(parsed.total);
      setHistoryHasMore(parsed.hasMore);
      setHistoryError(null);
    } catch (historyRefreshError) {
      setHistoryError(
        getApiErrorMessage(historyRefreshError, "Could not refresh credit history."),
      );
    }
  }, [loggedIn]);

  const finalizeCreditPurchase = useCallback(
    async (cashfreeOrderId) => {
      const result = await verifyCreditPurchasePayment(cashfreeOrderId);
      const paymentStatus = result?.paymentStatus ?? result?.payment_status;

      if (paymentStatus && paymentStatus !== "paid") {
        throw new Error("Payment was not completed.");
      }

      await refreshWalletAndHistory();
      setIsConfirmVisible(false);

      const purchased = Number(result?.credits);
      Toast.show({
        type: "success",
        text1: "Credits added",
        text2: Number.isFinite(purchased)
          ? `${purchased} credit${purchased === 1 ? "" : "s"} added to your wallet.`
          : "Your wallet was updated.",
      });
    },
    [refreshWalletAndHistory],
  );

  const handleConfirmPurchase = useCallback(async () => {
    if (!loggedIn) {
      const restored = await restoreAuthSession();
      if (!restored) {
        setIsConfirmVisible(false);
        setLoginSheetVisible(true);
        return;
      }
    }
    if (!unitPriceInr || isPurchasing || loadError || !selectedPackage) return;

    const creditCount = selectedPackage.credits;

    setIsPurchasing(true);

    try {
      const createResponse = await createCreditPurchase({ credits: creditCount });
      const purchase = createResponse?.purchase;
      const paymentSessionId = purchase?.payment_session_id;
      const cashfreeOrderId = purchase?.cashfree_order_id;
      const environment = purchase?.environment ?? "sandbox";

      if (!paymentSessionId || !cashfreeOrderId) {
        throw new Error("Payment session was not created.");
      }

      const checkoutParams = {
        paymentSessionId,
        orderId: cashfreeOrderId,
        environment,
      };

      if (shouldOpenWebCashfreeCheckout()) {
        setWebCheckout(checkoutParams);
        return;
      }
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Purchase failed",
        text2: getApiErrorMessage(error, "Could not complete the purchase."),
      });
    } finally {
      setIsPurchasing(false);
    }
  }, [
    loggedIn,
    unitPriceInr,
    isPurchasing,
    loadError,
    selectedPackage,
    finalizeCreditPurchase,
  ]);

  const handleWebCheckoutComplete = useCallback(
    async (cashfreeOrderId) => {
      setWebCheckout(null);
      setIsPurchasing(true);
      try {
        await finalizeCreditPurchase(cashfreeOrderId);
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Payment verification failed",
          text2: getApiErrorMessage(error, "Check your balance shortly."),
        });
      } finally {
        setIsPurchasing(false);
      }
    },
    [finalizeCreditPurchase],
  );

  const lastUpdatedLabel = !lastUpdatedAt
    ? "—"
    : Date.now() - lastUpdatedAt.getTime() < 60_000
      ? "Just now"
      : lastUpdatedAt.toLocaleTimeString("en-IN", {
          hour: "numeric",
          minute: "2-digit",
        });

  const canPurchase = Boolean(unitPriceInr) && catalogPackages.length > 0 && !loadError && !isLoading;
  const showFirstPurchaseOffer = !loggedIn || firstPurchase;
  const packageCards = mapPackageCards(catalogPackages, showFirstPurchaseOffer);

  const confirmSheet = selectedPackage ? (
      <PurchaseCreditsConfirmSheet
        visible={isConfirmVisible}
        creditCount={selectedPackage.credits}
        totalPriceLabel={selectedPackage.priceLabel}
        isConfirming={isPurchasing}
        onConfirm={() => void handleConfirmPurchase()}
        onCancel={handleClosePurchaseConfirm}
      />
    ) : null;

  const checkoutModal = webCheckout ? (
    <CashfreeCheckoutModal
      visible
      paymentSessionId={webCheckout.paymentSessionId}
      orderId={webCheckout.orderId}
      environment={webCheckout.environment}
      onClose={() => setWebCheckout(null)}
      onComplete={(orderId) => void handleWebCheckoutComplete(orderId)}
    />
  ) : null;

  if (isAdmin) {
    return (
      <ScreenContainer
        fullWidth={isWideLayout}
        compactPage={!isWideLayout}
        shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : "#FFFFFF"}
        className={isWideLayout ? "pb-0 pt-4" : "pb-0 pt-3"}
        innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
      >
        <View className="min-h-0 min-w-0 w-full flex-1 items-center justify-center px-6">
          <View
            className={`w-full max-w-md items-center bg-white px-6 py-12 ${
              isWideLayout ? "rounded-[28px]" : "rounded-[22px]"
            }`}
          >
            <View className="h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
              <Ionicons name="wallet-outline" size={28} color="#171717" />
            </View>
            <Text className="mt-4 text-center text-base font-bold text-neutral-900">
              Credits are not available for admins
            </Text>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      fullWidth={isWideLayout}
      compactPage={!isWideLayout}
      shellBackground={isWideLayout ? HOME_SHELL_BACKGROUND : "#FFFFFF"}
      className={isWideLayout ? "pb-0 pt-4" : "pb-0 pt-3"}
      innerStyle={isWideLayout ? undefined : { paddingBottom: tabBarHeight }}
    >
      <View className="min-h-0 min-w-0 w-full flex-1">
        <CreditsWideLayout
          compact={!isWideLayout}
          credits={credits}
          loadError={loadError}
          isLoading={isLoading}
          isBalanceRefreshing={isBalanceRefreshing}
          lastUpdatedLabel={lastUpdatedLabel}
          onRefreshBalance={loadCreditBalance}
          unitPriceLabel={unitPriceLabel}
          priceError={priceError}
          packages={packageCards}
          firstPurchase={showFirstPurchaseOffer}
          purchasingCredits={selectedPackage?.credits ?? null}
          canPurchase={canPurchase}
          isPurchasing={isPurchasing}
          onBuyPackage={(pkg) => void handleOpenPurchaseConfirm(pkg)}
          history={history}
          historyError={historyError}
          isHistoryRefreshing={isHistoryRefreshing}
          onRefreshHistory={() => void loadCreditHistory(historyPage)}
          historyPage={historyPage}
          historyPageSize={HISTORY_PAGE_SIZE}
          historyTotal={historyTotal}
          historyHasMore={historyHasMore}
          onHistoryPageChange={(page) => void loadCreditHistory(page)}
          isLoggedIn={loggedIn}
        />
      </View>
      {confirmSheet}
      <LoginRequiredSheet
        visible={loginSheetVisible}
        onClose={() => setLoginSheetVisible(false)}
        title="Sign in to buy credits"
        message="Purchases are tied to your client account. Sign in to continue to secure checkout."
      />
      {checkoutModal}
    </ScreenContainer>
  );
}
