import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { WebView } from "react-native-webview";

const CASHFREE_SDK_SRC = "https://sdk.cashfree.com/js/v3/cashfree.js";

/**
 * One hosted checkout at a time. A second `checkout()` on the same page
 * (double tap, or a re-render that restarts the effect) makes Cashfree skip
 * OTP and show "payment pending".
 *
 * @type {string | null}
 */
let activeCheckoutSessionId = null;

/** Layers currently mounted. Strict-mode remounts never drop this to 0. */
let checkoutOwnerCount = 0;

/** True once `cashfree.checkout()` has been called for the active session. */
let checkoutStarted = false;

/** @type {Map<string, Promise<unknown>>} */
const checkoutPromiseBySession = new Map();

/**
 * @param {string} url
 * @returns {boolean}
 */
function isCashfreeReturnUrl(url) {
  return (
    url.includes("order_id=") ||
    url.includes("/payments/return") ||
    url.includes("payment_status=SUCCESS")
  );
}

/**
 * Hosted checkout bootstrap HTML (full frame — use inside WebView or iframe).
 *
 * @param {"sandbox"|"production"} environment
 * @param {string} paymentSessionId
 * @returns {string}
 */
/**
 * @returns {Promise<((options: { mode: string }) => unknown)|null>}
 */
function loadCashfreeSdk() {
  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }

  if (typeof window.Cashfree === "function") {
    return Promise.resolve(window.Cashfree);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${CASHFREE_SDK_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Cashfree), {
        once: true,
      });
      existing.addEventListener("error", () => reject(new Error("Cashfree SDK failed to load")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = CASHFREE_SDK_SRC;
    script.async = true;
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error("Cashfree SDK failed to load"));
    document.head.appendChild(script);
  });
}

/**
 * Native WebView bootstrap HTML. Web uses the parent-page SDK instead.
 *
 * @param {"sandbox"|"production"} environment
 * @param {string} paymentSessionId
 * @returns {string}
 */
function buildCheckoutHtml(environment, paymentSessionId) {
  const mode = environment === "production" ? "production" : "sandbox";
  const safeSessionId = paymentSessionId.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover"
    />
    <script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script>
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        min-height: 100vh;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
        background: #ffffff;
      }
      .boot {
        font-family: system-ui, sans-serif;
        color: #6b7280;
        font-size: 14px;
        padding: 16px;
        text-align: center;
      }
    </style>
  </head>
  <body>
    <p class="boot">Opening secure checkout…</p>
    <script>
      (function () {
        function notifyParent(type) {
          try {
            window.parent.postMessage({ type: type }, "*");
          } catch (e) {}
        }

        try {
          var cashfree = Cashfree({ mode: "${mode}" });
          cashfree
            .checkout({
              paymentSessionId: "${safeSessionId}",
              redirectTarget: "_self",
            })
            .then(function (result) {
              if (result && result.paymentDetails) {
                notifyParent("CASHFREE_CHECKOUT_DONE");
              }
            })
            .catch(function () {
              document.body.innerHTML =
                '<p class="boot">Could not start checkout.</p>';
            });
        } catch (e) {
          document.body.innerHTML =
            '<p class="boot">Could not start checkout.</p>';
        }
      })();
    </script>
  </body>
</html>`;
}

/**
 * Full-screen iframe checkout for Expo web (escapes app max-width wrappers).
 *
 * @param {object} props
 * @param {string} props.paymentSessionId
 * @param {"sandbox"|"production"} props.environment
 * @param {() => void} props.onClose
 * @param {(orderId: string) => void} props.onComplete
 * @param {string} props.orderId
 * @returns {import("react").ReactElement}
 */
function WebCheckoutLayer({
  paymentSessionId,
  environment,
  onClose,
  onComplete,
  orderId,
}) {
  const [status, setStatus] = useState("Opening secure checkout…");
  const [showBoot, setShowBoot] = useState(true);
  const completedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onCompleteRef = useRef(onComplete);
  onCloseRef.current = onClose;
  onCompleteRef.current = onComplete;
  const mode = environment === "production" ? "production" : "sandbox";
  const returnUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return "";
    }
    return `${window.location.origin}/payments/return?order_id=${encodeURIComponent(orderId)}`;
  }, [orderId]);

  useEffect(() => {
    completedRef.current = false;
    let cancelled = false;
    checkoutOwnerCount += 1;

    if (!paymentSessionId) {
      setStatus("Could not start checkout.");
      return () => {
        cancelled = true;
        checkoutOwnerCount -= 1;
      };
    }

    // A checkout is already on screen. Starting another one makes Cashfree
    // report the order as pending and skip the OTP step.
    if (activeCheckoutSessionId && activeCheckoutSessionId !== paymentSessionId) {
      return () => {
        cancelled = true;
        checkoutOwnerCount -= 1;
      };
    }

    activeCheckoutSessionId = paymentSessionId;

    /**
     * @param {unknown} result
     */
    function handleCheckoutResult(result) {
      if (cancelled || completedRef.current) return;

      const outcome = /** @type {{ error?: unknown; redirect?: boolean; paymentDetails?: unknown } | null} */ (
        result
      );

      if (outcome?.error) {
        onCloseRef.current();
        return;
      }

      if (outcome?.redirect && returnUrl) {
        window.location.assign(returnUrl);
        return;
      }

      if (outcome?.paymentDetails) {
        completedRef.current = true;
        onCompleteRef.current(orderId);
      }
    }

    let promise = checkoutPromiseBySession.get(paymentSessionId);
    if (!promise) {
      promise = (async () => {
        const CashfreeCtor = await loadCashfreeSdk();
        if (checkoutOwnerCount === 0) return null;
        if (typeof CashfreeCtor !== "function") {
          throw new Error("Cashfree SDK unavailable");
        }

        const instanceOrPromise = CashfreeCtor({ mode });
        const cashfree =
          instanceOrPromise && typeof instanceOrPromise.then === "function"
            ? await instanceOrPromise
            : instanceOrPromise;

        if (checkoutOwnerCount === 0) return null;
        if (!cashfree || typeof cashfree.checkout !== "function") {
          throw new Error("Cashfree checkout is unavailable");
        }

        checkoutStarted = true;
        return cashfree.checkout({
          paymentSessionId,
          redirectTarget: "_modal",
          returnUrl,
        });
      })();
      checkoutPromiseBySession.set(paymentSessionId, promise);
    }

    setShowBoot(false);

    promise
      .then((result) => {
        if (result == null) return;
        handleCheckoutResult(result);
      })
      .catch((error) => {
        if (cancelled) return;
        const message =
          error instanceof Error ? error.message : "Could not start checkout.";
        setShowBoot(true);
        setStatus(message);
      })
      .finally(() => {
        checkoutStarted = false;
        if (activeCheckoutSessionId === paymentSessionId) {
          activeCheckoutSessionId = null;
        }
        checkoutPromiseBySession.delete(paymentSessionId);
      });

    return () => {
      cancelled = true;
      checkoutOwnerCount -= 1;
      const sessionAtCleanup = paymentSessionId;
      queueMicrotask(() => {
        if (checkoutOwnerCount > 0 || checkoutStarted) return;
        if (activeCheckoutSessionId === sessionAtCleanup) {
          activeCheckoutSessionId = null;
        }
        checkoutPromiseBySession.delete(sessionAtCleanup);
      });
    };
  }, [mode, orderId, paymentSessionId, returnUrl]);

  return (
    <View style={styles.webPortalRoot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close payment overlay"
        onPress={onClose}
        style={styles.webBackdrop}
      />

      {showBoot ? (
        <View style={styles.webBootMessage} pointerEvents="none">
          <Text style={styles.webBootText}>{status}</Text>
        </View>
      ) : null}

      <View style={styles.webHeaderOverlay} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close payment"
          onPress={onClose}
          style={styles.closeButton}
          hitSlop={12}
        >
          <Ionicons name="close" size={22} color="#111827" />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Native WebView checkout (iOS / Android).
 *
 * @param {object} props
 * @param {string} props.paymentSessionId
 * @param {"sandbox"|"production"} props.environment
 * @param {() => void} props.onClose
 * @param {(orderId: string) => void} props.onComplete
 * @param {string} props.orderId
 * @returns {import("react").ReactElement}
 */
function NativeWebViewCheckoutLayer({
  paymentSessionId,
  environment,
  onClose,
  onComplete,
  orderId,
}) {
  const html = useMemo(
    () => buildCheckoutHtml(environment, paymentSessionId),
    [environment, paymentSessionId],
  );

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close payment"
          onPress={onClose}
          style={styles.closeButton}
          hitSlop={12}
        >
          <Ionicons name="close" size={22} color="#111827" />
        </Pressable>
      </View>

      <WebView
        style={styles.webview}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        scalesPageToFit={Platform.OS === "android"}
        androidLayerType="hardware"
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustContentInsets
        scrollEnabled
        nestedScrollEnabled
        source={{
          html,
          baseUrl: "https://wensforce.app",
        }}
        onNavigationStateChange={(event) => {
          const url = event.url ?? "";
          if (isCashfreeReturnUrl(url)) {
            onComplete(orderId);
          }
        }}
        startInLoadingState
      />
    </SafeAreaView>
  );
}

/**
 * Cashfree hosted checkout — iframe portal on web, WebView on native.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.paymentSessionId
 * @param {"sandbox"|"production"} props.environment
 * @param {() => void} props.onClose
 * @param {(orderId: string) => void} props.onComplete
 * @param {string} props.orderId
 * @returns {import("react").ReactElement|null}
 */
export default function CashfreeCheckoutModal({
  visible,
  paymentSessionId,
  environment,
  onClose,
  onComplete,
  orderId,
}) {
  if (!visible) {
    return null;
  }

  if (Platform.OS === "web" && typeof document !== "undefined") {
    return createPortal(
      <WebCheckoutLayer
        paymentSessionId={paymentSessionId}
        environment={environment}
        onClose={onClose}
        onComplete={onComplete}
        orderId={orderId}
      />,
      document.body,
    );
  }

  const layer = (
    <NativeWebViewCheckoutLayer
      paymentSessionId={paymentSessionId}
      environment={environment}
      onClose={onClose}
      onComplete={onComplete}
      orderId={orderId}
    />
  );

  if (Platform.OS === "ios") {
    return <FullWindowOverlay style={styles.overlay}>{layer}</FullWindowOverlay>;
  }

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.modalShell}>{layer}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  modalShell: {
    flex: 1,
    width: "100%",
  },
  webPortalRoot: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100vw",
    height: "100vh",
    zIndex: 100000,
    alignItems: "center",
    justifyContent: "center",
  },
  webBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  webBootMessage: {
    position: "relative",
    zIndex: 2,
    maxWidth: 320,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  webBootText: {
    color: "#F9FAFB",
    fontSize: 14,
    textAlign: "center",
  },
  safeRoot: {
    flex: 1,
    width: "100%",
    backgroundColor: "#ffffff",
  },
  header: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  closeButton: {
    height: 40,
    width: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(243, 244, 246, 0.95)",
  },
  webview: {
    flex: 1,
    width: "100%",
    backgroundColor: "#ffffff",
  },
  webHeaderOverlay: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 100001,
  },
});
