import { useEffect, useRef } from "react";
import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useOnline } from "../../hooks/useOnline";

export const OFFLINE_PATH = "/offline";

/**
 * Snapshot the current route, including query params, so we can restore it.
 *
 * @param {string} pathname
 * @param {string} paramsKey
 * @returns {{ pathname: string; params?: Record<string, string> }}
 */
function captureHref(pathname, paramsKey) {
  /** @type {Record<string, string>} */
  const params = {};
  const parsed = paramsKey ? JSON.parse(paramsKey) : {};

  for (const [key, value] of Object.entries(parsed)) {
    if (value == null || value === "") continue;
    params[key] = Array.isArray(value) ? value.map(String).join(",") : String(value);
  }

  if (Object.keys(params).length === 0) return { pathname: pathname || "/" };
  return { pathname: pathname || "/", params };
}

/**
 * Sends every screen to `/offline` while the client is offline, then returns
 * to the page they were on once the connection is back.
 *
 * @returns {null}
 */
export default function OfflineRedirect() {
  const { online } = useOnline();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const router = useRouter();
  const returnHrefRef = useRef(/** @type {{ pathname: string; params?: Record<string, string> }} */ ({
    pathname: "/",
  }));
  const paramsKey = JSON.stringify(params ?? {});

  useEffect(() => {
    if (online == null) return;

    if (!online) {
      if (pathname !== OFFLINE_PATH) {
        returnHrefRef.current = captureHref(pathname, paramsKey);
        router.replace(OFFLINE_PATH);
      }
      return;
    }

    if (pathname === OFFLINE_PATH) {
      const back = returnHrefRef.current;
      const target =
        !back?.pathname || back.pathname === OFFLINE_PATH ? { pathname: "/" } : back;
      router.replace(target);
    }
  }, [online, pathname, paramsKey, router]);

  return null;
}
