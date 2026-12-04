/**
 * Runs a callback after the next two animation frames (post-layout paint).
 *
 * @param {() => void} callback
 */
export function afterNextFrame(callback) {
  requestAnimationFrame(() => {
    requestAnimationFrame(callback);
  });
}

/**
 * @param {() => void} callback
 */
function runWhenIdle(callback) {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(() => {
      callback();
    });
    return;
  }

  setTimeout(callback, 0);
}

/**
 * Defers navigation until the UI is idle and the next frames have painted.
 *
 * @param {() => void} navigate
 */
export function navigateWhenReady(navigate) {
  runWhenIdle(() => {
    afterNextFrame(navigate);
  });
}

/**
 * Prefetches an expo-router destination when supported.
 *
 * @param {import("expo-router").Router} router
 * @param {string | { pathname: string; params?: Record<string, string> }} href
 * @returns {Promise<void>}
 */
export async function prefetchRoute(router, href) {
  if (typeof router.prefetch !== "function") {
    return;
  }

  try {
    await router.prefetch(href);
  } catch {
    // Prefetch is best-effort only.
  }
}
