import { useEffect, useRef, useState } from "react";
import { findNodeHandle, Platform } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

export const SCROLL_ENTER_MS = 520;
export const SCROLL_STAGGER_MS = 110;
export const SCROLL_RISE_PX = 18;
const EASE = Easing.out(Easing.cubic);

/**
 * @param {unknown} component
 * @returns {Element|null}
 */
function resolveElement(component) {
  if (!component) return null;
  if (typeof Element !== "undefined" && component instanceof Element) {
    return component;
  }

  const node = findNodeHandle(/** @type {import("react").Component} */ (component));
  if (typeof Element !== "undefined" && node instanceof Element) {
    return node;
  }

  return null;
}

/**
 * @param {Element} node
 * @returns {Element|null}
 */
function nearestScrollRoot(node) {
  let scrollRoot = node.parentElement;
  while (scrollRoot) {
    const overflowY = window.getComputedStyle(scrollRoot).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      scrollRoot.scrollHeight > scrollRoot.clientHeight + 8
    ) {
      return scrollRoot;
    }
    scrollRoot = scrollRoot.parentElement;
  }
  return null;
}

/**
 * Plays when `sectionRef` crosses the vertical center of the home scroller,
 * and resets when it fully leaves so the next visit can replay.
 * Pass `{ center: false }` to start once about 28% of the section is visible.
 * Native / missing IO falls back to playing immediately.
 *
 * @param {import("react").RefObject<unknown>} sectionRef
 * @param {{ center?: boolean }} [options]
 * @returns {{ play: boolean, enterId: number, hostReady: boolean, onHostLayout: () => void }}
 */
export function useScrollEnterPlay(sectionRef, options = {}) {
  const center = options.center !== false;
  const [play, setPlay] = useState(Platform.OS !== "web");
  const [enterId, setEnterId] = useState(0);
  const [hostReady, setHostReady] = useState(false);
  const inViewRef = useRef(Platform.OS !== "web");

  useEffect(() => {
    if (!hostReady) return undefined;

    const node = resolveElement(sectionRef.current);
    if (!node || typeof IntersectionObserver === "undefined") {
      inViewRef.current = true;
      setPlay(true);
      return undefined;
    }

    const root = nearestScrollRoot(node);

    const markEntered = () => {
      if (inViewRef.current) return;
      inViewRef.current = true;
      setEnterId((id) => id + 1);
      setPlay(true);
    };

    const markLeft = () => {
      if (!inViewRef.current) return;
      inViewRef.current = false;
      setPlay(false);
    };

    if (!center) {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries.find((item) => item.target === node) ?? entries[0];
          if (!entry) return;

          const nowInView = entry.isIntersecting && entry.intersectionRatio >= 0.28;
          if (nowInView) {
            markEntered();
            return;
          }

          if (!entry.isIntersecting) markLeft();
        },
        { root, threshold: [0, 0.08, 0.28, 0.4, 0.6, 1] },
      );

      observer.observe(node);
      return () => observer.disconnect();
    }

    const centerObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((item) => item.target === node) ?? entries[0];
        if (entry?.isIntersecting) markEntered();
      },
      { root, rootMargin: "-40% 0px -40% 0px", threshold: 0 },
    );

    const exitObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((item) => item.target === node) ?? entries[0];
        if (entry && !entry.isIntersecting) markLeft();
      },
      { root, threshold: 0 },
    );

    centerObserver.observe(node);
    exitObserver.observe(node);
    return () => {
      centerObserver.disconnect();
      exitObserver.disconnect();
    };
  }, [center, hostReady, sectionRef]);

  return {
    play,
    enterId,
    hostReady,
    onHostLayout: () => {
      if (!hostReady) setHostReady(true);
    },
  };
}

/**
 * @param {object} props
 * @param {number} props.index
 * @param {boolean} props.play
 * @param {boolean} [props.rise]
 * @param {import("react").ReactNode} props.children
 * @param {string} [props.className]
 * @param {import("react-native").StyleProp<import("react-native").ViewStyle>} [props.style]
 * @returns {import("react").ReactElement}
 */
export function ScrollEnter({ index, play, rise = false, children, className, style }) {
  const progress = useSharedValue(Platform.OS === "web" ? 0 : 1);

  useEffect(() => {
    cancelAnimation(progress);

    if (!play) {
      progress.value = 0;
      return;
    }

    progress.value = 0;
    progress.value = withDelay(
      index * SCROLL_STAGGER_MS + (rise ? 0 : 160),
      withTiming(1, { duration: SCROLL_ENTER_MS, easing: EASE }),
    );
  }, [index, play, progress, rise]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: rise ? [{ translateY: (1 - progress.value) * SCROLL_RISE_PX }] : undefined,
  }));

  return (
    <Animated.View className={className} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
