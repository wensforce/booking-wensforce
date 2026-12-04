import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";

const GET_STARTED_PATH = "/(auth)/(pages)/(getStarted)/getStarted";
const HOME_PATH = "/(main)/(tabs)/home";

/** @type {string | null} */
let pendingReturnHref = null;

/**
 * Auth screens are not actions to resume.
 *
 * @param {string} pathname
 * @returns {boolean}
 */
function isAuthPath(pathname) {
  return /^\/(getStarted|login|otp|location)(\/|$)/.test(pathname);
}

/**
 * @param {string} pathname
 * @param {Record<string, unknown>} params
 * @returns {string}
 */
function toHref(pathname, params) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item == null || typeof item === "object" || item === "") continue;
        search.append(key, String(item));
      }
      continue;
    }

    if (value == null || typeof value === "object" || value === "") continue;
    search.append(key, String(value));
  }

  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Remembers the screen the client was on before sign-in.
 *
 * @param {string} href
 */
export function rememberAuthReturn(href) {
  const pathname = href.split("?")[0] ?? "";
  if (!pathname || pathname === "/" || isAuthPath(pathname)) return;
  pendingReturnHref = href;
}

/**
 * After OTP or terms, restore the interrupted screen.
 * Home is only used when sign-in did not start from another action.
 *
 * @param {{ dismissTo: (href: string) => void, replace: (href: string) => void }} router
 */
export function finishAuthNavigation(router) {
  const href = pendingReturnHref;
  pendingReturnHref = null;

  if (href) {
    router.dismissTo(href);
    return;
  }

  router.replace(HOME_PATH);
}

/**
 * Opens sign-in and keeps the current screen so it can be restored.
 *
 * @returns {() => void}
 */
export function useOpenSignIn() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const href = useMemo(() => toHref(pathname || "/", params), [params, pathname]);

  return useCallback(() => {
    rememberAuthReturn(href);
    router.push(GET_STARTED_PATH);
  }, [href, router]);
}
