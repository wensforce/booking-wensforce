import { useEffect, useRef } from "react";
import { Animated, Easing as RNEasing } from "react-native";
import {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export const COMPACT_POPUP_DURATION_MS = 420;
export const COMPACT_POPUP_BACKDROP_OPACITY = 0.42;
export const COMPACT_POPUP_INITIAL_SCALE = 0.9;

/**
 * Center scale + fade for compact screens on Android (Reanimated).
 *
 * @returns {{
 *   backdropStyle: import("react-native-reanimated").AnimatedStyle;
 *   panelStyle: import("react-native-reanimated").AnimatedStyle;
 * }}
 */
export function useCompactPopupEnter() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: COMPACT_POPUP_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 1],
      [0, COMPACT_POPUP_BACKDROP_OPACITY],
    ),
  }));

  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      {
        scale: interpolate(
          progress.value,
          [0, 1],
          [COMPACT_POPUP_INITIAL_SCALE, 1],
        ),
      },
    ],
  }));

  return { backdropStyle, panelStyle };
}

/**
 * Same center scale + fade on web, using the React Native animated API so the
 * panel does not stay at opacity 0 when Reanimated worklets do not run.
 *
 * @returns {{
 *   backdropStyle: { opacity: Animated.AnimatedInterpolation<number> };
 *   panelStyle: {
 *     opacity: Animated.Value;
 *     transform: { scale: Animated.AnimatedInterpolation<number> }[];
 *   };
 * }}
 */
export function useWebCompactPopupEnter() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: COMPACT_POPUP_DURATION_MS,
      easing: RNEasing.out(RNEasing.cubic),
      useNativeDriver: false,
    });

    animation.start();

    return () => {
      animation.stop();
    };
  }, [progress]);

  const backdropStyle = {
    opacity: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, COMPACT_POPUP_BACKDROP_OPACITY],
    }),
  };

  const panelStyle = {
    opacity: progress,
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [COMPACT_POPUP_INITIAL_SCALE, 1],
        }),
      },
    ],
  };

  return { backdropStyle, panelStyle };
}
