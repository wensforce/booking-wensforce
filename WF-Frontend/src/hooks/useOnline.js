import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as Network from "expo-network";
import { Platform } from "react-native";

/**
 * @param {import("expo-network").NetworkState | null | undefined} state
 * @returns {boolean}
 */
function networkStateIsOnline(state) {
  if (!state) return true;
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

/**
 * Web knows connectivity before the first paint. Native waits for expo-network.
 *
 * @returns {boolean | null}
 */
function readInitialOnline() {
  if (
    Platform.OS === "web" &&
    typeof navigator !== "undefined" &&
    typeof navigator.onLine === "boolean"
  ) {
    return navigator.onLine;
  }
  return null;
}

const NetworkContext = createContext({
  /** `null` until the first native reading. */
  online: /** @type {boolean | null} */ (null),
  checking: false,
  /** @returns {Promise<boolean>} */
  refresh: async () => true,
});

/**
 * One connectivity subscription for the whole app.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children
 * @returns {import("react").ReactElement}
 */
export function NetworkProvider({ children }) {
  const [online, setOnline] = useState(readInitialOnline);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Network.getNetworkStateAsync()
      .then((state) => {
        if (!cancelled) setOnline(networkStateIsOnline(state));
      })
      .catch(() => {
        if (!cancelled) setOnline((current) => (current == null ? true : current));
      });

    const subscription = Network.addNetworkStateListener((state) => {
      setOnline(networkStateIsOnline(state));
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const state = await Network.getNetworkStateAsync();
      const next = networkStateIsOnline(state);
      setOnline(next);
      return next;
    } catch {
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  const value = useMemo(
    () => ({ online, checking, refresh }),
    [online, checking, refresh],
  );

  return (
    <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>
  );
}

/**
 * @returns {{ online: boolean | null; checking: boolean; refresh: () => Promise<boolean> }}
 */
export function useOnline() {
  return useContext(NetworkContext);
}
