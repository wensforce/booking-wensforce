import { BlurView } from "expo-blur";
import { useEffect } from "react";
import { Modal, Platform, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const ACCENT = "#F5B400";
const BUBBLE = 10;
const PULSE_MS = 360;

/**
 * Three gold bubbles. With `overlay`, a full-window frost covers the current
 * screen until the next page takes over.
 *
 * @param {object} [props]
 * @param {boolean} [props.overlay=false]
 * @param {"auto"|"none"|"box-none"|"box-only"} [props.pointerEvents]
 * @returns {import("react").ReactElement}
 */
export default function BubbleBufferLoader({ overlay = false, pointerEvents }) {
  const bubbles = (
    <View style={styles.row}>
      <Bubble delay={0} />
      <Bubble delay={140} />
      <Bubble delay={280} />
    </View>
  );

  if (!overlay) {
    return <View style={styles.centered}>{bubbles}</View>;
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      presentationStyle="overFullScreen"
      hardwareAccelerated
    >
      <View pointerEvents={pointerEvents ?? "auto"} style={styles.screen}>
        <BlurView
          pointerEvents="none"
          intensity={80}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.frost} />
        {bubbles}
      </View>
    </Modal>
  );
}

/**
 * @param {{ delay: number }} props
 * @returns {import("react").ReactElement}
 */
function Bubble({ delay }) {
  const scale = useSharedValue(0.45);
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) }),
          withTiming(0.45, { duration: PULSE_MS, easing: Easing.in(Easing.quad) }),
        ),
        -1,
        false,
      ),
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: PULSE_MS }),
          withTiming(0.35, { duration: PULSE_MS }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, opacity, scale]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={[styles.bubble, style]} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: "100%",
    height: "100%",
    minHeight: Platform.OS === "web" ? "100vh" : undefined,
    alignItems: "center",
    justifyContent: "center",
  },
  frost: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    backgroundColor: ACCENT,
  },
});
