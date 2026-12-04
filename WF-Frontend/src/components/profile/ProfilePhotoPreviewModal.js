import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Image, Modal, Platform, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ProfilePhotoWatermarks from "./ProfilePhotoWatermarks";

const MIN_SCALE = 1;
const MAX_SCALE = 4;

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  "worklet";
  return Math.min(max, Math.max(min, value));
}

/**
 * Full-screen profile photo preview. Pinch, double-tap, mouse wheel, and the
 * zoom buttons enlarge the photo; a drag moves it while it is enlarged.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string|null|undefined} props.uri
 * @param {string} [props.watermarkText]
 * @param {string} [props.title]
 * @param {() => void} props.onClose
 * @returns {import("react").ReactElement|null}
 */
export default function ProfilePhotoPreviewModal({
  visible,
  uri,
  watermarkText = "",
  title = "Profile photo",
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const trimmed = uri?.trim();
  const frameRef = useRef(/** @type {View|null} */ (null));
  const [box, setBox] = useState({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const frameWidth = useSharedValue(0);
  const frameHeight = useSharedValue(0);

  const resetZoom = () => {
    scale.value = 1;
    savedScale.value = 1;
    translateX.value = 0;
    translateY.value = 0;
    savedX.value = 0;
    savedY.value = 0;
  };

  useEffect(() => {
    resetZoom();
  }, [trimmed, visible]);

  useEffect(() => {
    if (Platform.OS !== "web" || !visible) return undefined;
    const node = frameRef.current;
    if (!node || typeof node.addEventListener !== "function") return undefined;

    /**
     * @param {WheelEvent} event
     */
    const onWheel = (event) => {
      event.preventDefault();
      const next = clamp(
        scale.value * (event.deltaY < 0 ? 1.12 : 1 / 1.12),
        MIN_SCALE,
        MAX_SCALE,
      );
      scale.value = next;
      savedScale.value = next;
      if (next === MIN_SCALE) {
        translateX.value = 0;
        translateY.value = 0;
        savedX.value = 0;
        savedY.value = 0;
      }
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [visible, trimmed, savedScale, savedX, savedY, scale, translateX, translateY]);

  /**
   * @param {number} factor
   */
  const zoomBy = (factor) => {
    const next = clamp(scale.value * factor, MIN_SCALE, MAX_SCALE);
    scale.value = withTiming(next, { duration: 180 });
    savedScale.value = next;
    if (next === MIN_SCALE) {
      translateX.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(0, { duration: 180 });
      savedX.value = 0;
      savedY.value = 0;
    }
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = clamp(savedScale.value * event.scale, MIN_SCALE, MAX_SCALE);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= MIN_SCALE) {
        scale.value = withTiming(MIN_SCALE);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedScale.value = MIN_SCALE;
        savedX.value = 0;
        savedY.value = 0;
      }
    });

  const pan = Gesture.Pan()
    .manualActivation(true)
    .onTouchesMove((_event, state) => {
      if (scale.value > MIN_SCALE) state.activate();
      else state.fail();
    })
    .onUpdate((event) => {
      const maxX = Math.max(0, ((scale.value - 1) * frameWidth.value) / 2);
      const maxY = Math.max(0, ((scale.value - 1) * frameHeight.value) / 2);
      translateX.value = clamp(savedX.value + event.translationX, -maxX, maxX);
      translateY.value = clamp(savedY.value + event.translationY, -maxY, maxY);
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(250)
    .onEnd(() => {
      if (scale.value > MIN_SCALE) {
        scale.value = withTiming(MIN_SCALE);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedScale.value = MIN_SCALE;
        savedX.value = 0;
        savedY.value = 0;
        return;
      }
      const next = 2;
      scale.value = withTiming(next);
      savedScale.value = next;
    });

  const zoomGesture = Gesture.Simultaneous(pinch, pan, doubleTap);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  if (!trimmed) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 bg-black/95">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo preview"
            onPress={onClose}
            className="absolute inset-0"
          />

          <View
            className="absolute left-0 right-0 z-10 flex-row items-center justify-between px-4"
            style={{ top: Math.max(insets.top, Platform.OS === "web" ? 16 : 12) }}
          >
            <Text className="min-w-0 flex-1 text-base font-semibold text-white" numberOfLines={1}>
              {title}
            </Text>
            <View className="flex-row items-center gap-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Zoom out"
                onPress={() => zoomBy(1 / 1.4)}
                className="h-10 w-10 items-center justify-center rounded-full bg-white/10 active:opacity-80"
              >
                <Ionicons name="remove" size={22} color="#FFFFFF" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Zoom in"
                onPress={() => zoomBy(1.4)}
                className="h-10 w-10 items-center justify-center rounded-full bg-white/10 active:opacity-80"
              >
                <Ionicons name="add" size={22} color="#FFFFFF" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                className="h-10 w-10 items-center justify-center rounded-full bg-white/10 active:opacity-80"
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View
            className="flex-1 px-4"
            style={{
              paddingTop: Math.max(insets.top, 16) + 56,
              paddingBottom: Math.max(insets.bottom, 16),
              overflow: "hidden",
              touchAction: "none",
            }}
          >
            <View
              ref={frameRef}
              style={{ flex: 1 }}
              onLayout={(event) => {
                const width = Math.round(event.nativeEvent.layout.width);
                const height = Math.round(event.nativeEvent.layout.height);
                frameWidth.value = width;
                frameHeight.value = height;
                if (width > 0 && height > 0 && (width !== box.width || height !== box.height)) {
                  setBox({ width, height });
                }
              }}
            >
            {box.width > 0 ? (
              <GestureDetector gesture={zoomGesture}>
                <Animated.View style={[{ width: box.width, height: box.height }, imageStyle]}>
                  <View className="relative overflow-hidden rounded-2xl" style={box}>
                    <Image
                      source={{ uri: trimmed }}
                      style={box}
                      resizeMode="contain"
                      accessibilityLabel="Profile photo preview"
                    />
                    {watermarkText?.trim() ? (
                      <ProfilePhotoWatermarks text={watermarkText.trim()} />
                    ) : null}
                  </View>
                </Animated.View>
              </GestureDetector>
            ) : null}
            </View>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
