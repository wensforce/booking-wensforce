import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  cancelAnimation,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const PRIMARY = "#F5B400";
/** Horizontal distance between neighbouring mini cards. */
const STEP = 96;
const CARD_WIDTH = 84;
const CARD_HEIGHT = 110;
/** Mini cards laid out around the centre; identical, so the loop reset is seamless. */
const PAGER_CARD_INDEXES = [-3, -2, -1, 0, 1, 2, 3];
/**
 * "stack" (listing carousel): only the active card and its direct neighbours exist;
 * anything two or more steps away is hidden, exactly like the real carousel.
 */
const STACK_CARD_INDEXES = [-2, -1, 0, 1, 2];
/**
 * Stack neighbours sit this far behind the active card — scaled-down version of the
 * listing carousel's actual resting peek (a thin sliver, only a few px on a ~425px
 * wide card). Kept a little larger than a literal scale-down so it still reads at
 * 84px, but tighter than before so it doesn't look like a wide card-peek.
 */
const STACK_SIDE_OFFSET = 14;
/** Neighbour scale in the stack, same as the listing carousel (0.92). */
const STACK_SIDE_SCALE = 0.9;
/** How far the finger travels in the stack demo (finger covers the drag part only). */
const STACK_HAND_TRAVEL = 84;
/**
 * Stack cycle fractions: finger drags, lifts (card snaps), snap ends. The real
 * carousel holds on a card for a good while, then the swipe itself resolves almost
 * instantly (drag + snap together land well under half a second) — so the hold
 * below is long and the drag/release window is short, not a slow deliberate drag.
 */
const STACK_TOUCH_DOWN_AT = 0.12;
const STACK_DRAG_START_AT = 0.18;
const STACK_DRAG_END_AT = 0.4;
const STACK_RELEASE_END_AT = 0.5;
/**
 * Swipe progress reached when the finger lifts. Solves
 * drag speed = release speed:  p / (0.925 · dragLen) = 3 · (1 − p) / releaseLen.
 * dragLen = 0.22, releaseLen = 0.10 → p ≈ 0.859.
 */
const STACK_RELEASE_AT_PROGRESS = 0.859;
/**
 * One full demo loop is two swipes back to back — forward (next card, drag left)
 * then backward (previous card, drag right) — so both directions get shown, not
 * just one. `clock` still runs 0 → 1 linearly once per loop; it's split into two
 * equal halves below, each reusing the exact same per-swipe timing (rest → drag →
 * snap) as a single swipe, just mirrored for the second half. HALF_MS is that
 * per-swipe duration (matches the earlier single-direction tuning); CYCLE_MS is
 * just double it.
 */
const HALF_MS = 2000;
const CYCLE_MS = HALF_MS * 2;
/** Per-swipe fractions (0..1 of ONE half), reused for both directions. */
const TOUCH_DOWN_AT = 0.18;
const SWIPE_START_AT = 0.26;
const SWIPE_END_AT = 0.9;

/**
 * Finger-follow progress while dragging (stack variant): 0 → STACK_RELEASE_AT_PROGRESS.
 * A short ease-in avoids an instant jump to full speed when the finger starts moving.
 *
 * Must stay above `swipeProgress`: worklets capture the functions they call when they
 * are defined, so a helper declared later would be `undefined` inside the worklet.
 *
 * @param {number} clockValue
 * @returns {number}
 */
function stackDragProgress(clockValue) {
  "worklet";

  const d = interpolate(
    clockValue,
    [STACK_DRAG_START_AT, STACK_DRAG_END_AT],
    [0, 1],
    Extrapolation.CLAMP,
  );
  const EASE = 0.15;
  const shaped = d < EASE ? (d * d) / (2 * EASE) : d - EASE / 2;
  return STACK_RELEASE_AT_PROGRESS * (shaped / (1 - EASE / 2));
}

/**
 * Eased swipe progress (0 → 1) for a given clock value.
 *
 * @param {number} clockValue
 * @param {boolean} isStack
 * @returns {number}
 */
function swipeProgress(clockValue, isStack) {
  "worklet";

  if (isStack) {
    // Same two phases as a real swipe on the listing carousel:
    //  1. drag   — the card follows the finger 1:1 (linear, with a tiny ease-in),
    //  2. release — the carousel snaps the rest of the way with Easing.out(cubic).
    // STACK_RELEASE_AT_PROGRESS is chosen so the snap starts at exactly the speed
    // the finger was moving, so there is no jump when the finger lifts.
    if (clockValue < STACK_DRAG_END_AT) {
      return stackDragProgress(clockValue);
    }

    const t = interpolate(
      clockValue,
      [STACK_DRAG_END_AT, STACK_RELEASE_END_AT],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const inverse = 1 - t;
    return (
      STACK_RELEASE_AT_PROGRESS +
      (1 - STACK_RELEASE_AT_PROGRESS) * (1 - inverse * inverse * inverse)
    );
  }

  const linear = interpolate(
    clockValue,
    [SWIPE_START_AT, SWIPE_END_AT],
    [0, 1],
    Extrapolation.CLAMP,
  );

  // smoothstep ease-in-out
  return linear * linear * (3 - 2 * linear);
}

/**
 * Net card progress across the two-swipe loop: 0 → 1 over the forward half, then
 * back 1 → 0 over the backward half. Both halves reuse `swipeProgress`, so the
 * two meet continuously at clock 0.5 and at the loop restart.
 *
 * Returns a plain number rather than a `{ half, localT }` object: this runs on
 * the UI thread on every frame, and allocating an object per frame is enough GC
 * churn on its own to show up as stutter.
 *
 * Declared after `swipeProgress` — worklets capture the functions they call at
 * definition time, so a helper declared earlier would see `undefined`.
 *
 * @param {number} clockValue
 * @param {boolean} isStack
 * @returns {number}
 */
function netSwipeProgress(clockValue, isStack) {
  "worklet";

  if (clockValue < 0.5) {
    return swipeProgress(clockValue / 0.5, isStack);
  }
  return 1 - swipeProgress((clockValue - 0.5) / 0.5, isStack);
}

/**
 * One mini profile card. Position, scale and opacity follow the shared `progress`
 * (0 → 1 = one full swipe), mimicking the real carousel's centre / side cards.
 *
 * @param {object} props
 * @param {number} props.index
 * @param {import("react-native-reanimated").SharedValue<number>} props.progress
 * @param {boolean} props.isStack
 * @returns {import("react").ReactElement}
 */
function MiniCard({ index, progress, isStack }) {
  const style = useAnimatedStyle(() => {
    const offset = index - netSwipeProgress(progress.value, isStack);

    if (isStack) {
      // Mirrors the listing carousel's itemAnimation: neighbours tuck behind the
      // active card (small x offset, scale 0.92); the active card is on top; cards
      // two or more steps away are hidden and lowest in the stack.
      //
      // zIndex is a DISCRETE slot, not an interpolated value. Interpolating it
      // caused the jitter two ways:
      //   * Mid-swipe the outgoing and incoming card interpolated to the exact
      //     same zIndex (both 4.5 at the halfway point), so their paint order was
      //     a tie and could flip from frame to frame — the visible flicker.
      //   * A zIndex that changes every frame makes Android re-sort the view
      //     hierarchy every frame, which stutters on its own.
      // Rounding picks one winner at the crossover (-0.5 rounds to 0, +0.5 rounds
      // to 1), so the swap happens once, cleanly, and the value is otherwise a
      // stable integer that the renderer can leave alone.
      const slot = Math.abs(Math.round(offset));

      return {
        opacity: interpolate(
          offset,
          [-2, -1, 0, 1, 2],
          [0, 1, 1, 1, 0],
          Extrapolation.CLAMP,
        ),
        zIndex: slot === 0 ? 6 : slot === 1 ? 3 : 1,
        transform: [
          {
            translateX: interpolate(
              offset,
              [-1, 0, 1],
              [-STACK_SIDE_OFFSET, 0, STACK_SIDE_OFFSET],
              Extrapolation.CLAMP,
            ),
          },
          {
            scale: interpolate(
              offset,
              [-1, 0, 1],
              [STACK_SIDE_SCALE, 1, STACK_SIDE_SCALE],
              Extrapolation.CLAMP,
            ),
          },
        ],
      };
    }

    const distance = Math.min(Math.abs(offset), 1);

    return {
      opacity: interpolate(distance, [0, 1], [1, 0.55], Extrapolation.CLAMP),
      transform: [
        { translateX: offset * STEP },
        {
          scale: interpolate(distance, [0, 1], [1, 0.88], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    // The card's content never changes — only its transform and opacity — so it
    // can be rasterized once and the texture moved around. That stops the 1px
    // border and the shadow from being re-rasterized on every frame of the
    // scale animation, which is what makes the edges shimmer.
    // Safe here because these cards only ever scale DOWN (0.9 → 1.0): a
    // rasterized layer scaled past 1.0 would soften, scaled under it will not.
    <Animated.View
      style={[styles.miniCard, style]}
      renderToHardwareTextureAndroid
      shouldRasterizeIOS
    >
      <View style={styles.miniImage} />
      <View style={styles.miniLine} />
      <View style={[styles.miniLine, { width: "55%" }]} />
      <View style={styles.miniButton} />
    </Animated.View>
  );
}

/**
 * First-time hint for the compact listing carousel. Shows a live demo of cards
 * sliding past while a hand swipes, looping until the user taps "Got it".
 *
 * @param {object} props
 * @param {() => void} props.onDismiss Backdrop tap — closes without persisting.
 * @param {() => void} [props.onGotIt] "Got it" button — defaults to `onDismiss`.
 * @param {string} [props.title]
 * @param {string} [props.subtitle]
 * @param {"listing"|"category"} [props.variant] "listing" = stacked deck like the
 *   listing carousel; "category" = side-by-side pager like the service type page.
 * @returns {import("react").ReactElement}
 */
export default function SwipeTutorialOverlay({
  onDismiss,
  onGotIt,
  title = "Swipe to view more profiles",
  subtitle = "Drag a card left or right to browse through profiles.",
  variant = "listing",
}) {
  const isStack = variant !== "category";
  const cardIndexes = isStack ? STACK_CARD_INDEXES : PAGER_CARD_INDEXES;
  /**
   * Single linear clock (0 → 1 over one cycle). Everything else is derived from it
   * in the animated styles, so there is just one plain `withRepeat(withTiming)`
   * running — the most reliable setup on Android.
   */
  const clock = useSharedValue(0);

  useEffect(() => {
    clock.value = 0;
    clock.value = withRepeat(
      withTiming(1, { duration: CYCLE_MS, easing: Easing.linear }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(clock);
    };
  }, [clock]);

  const handStyle = useAnimatedStyle(() => {
    // Forward half drags right → left (next card); the backward half mirrors it,
    // left → right (previous card) — same shapes as a single swipe, just flipped.
    // Split inline with plain locals so nothing is allocated per frame.
    const forward = clock.value < 0.5;
    const localT = forward ? clock.value / 0.5 : (clock.value - 0.5) / 0.5;
    const dirSign = forward ? 1 : -1;

    if (isStack) {
      // The finger only exists while touching: lands, drags with the card, then lifts
      // (fades) while the carousel finishes the snap on its own.
      const finger = stackDragProgress(localT) / STACK_RELEASE_AT_PROGRESS;
      const touching = interpolate(
        localT,
        [0, STACK_TOUCH_DOWN_AT, STACK_DRAG_END_AT],
        [0, 1, 1],
        Extrapolation.CLAMP,
      );
      const lifted = interpolate(
        localT,
        [STACK_DRAG_END_AT, STACK_DRAG_END_AT + 0.08],
        [0, 1],
        Extrapolation.CLAMP,
      );

      return {
        // Fades in at the start of each half so neither the loop restart nor the
        // switch from forward to backward swipe ever makes it pop.
        opacity:
          (0.7 + 0.3 * touching) *
          (1 - lifted) *
          interpolate(localT, [0, 0.08], [0, 1], Extrapolation.CLAMP),
        transform: [
          { translateX: dirSign * (0.5 - finger) * STACK_HAND_TRAVEL },
          { scale: 1 - 0.12 * touching * (1 - lifted) },
        ],
      };
    }

    const p = swipeProgress(localT, isStack);
    const travel = STEP;
    const touch = interpolate(
      localT,
      [0, TOUCH_DOWN_AT, SWIPE_END_AT, 1],
      [0, 1, 1, 0],
      Extrapolation.CLAMP,
    );

    return {
      opacity: 0.7 + 0.3 * touch,
      transform: [
        { translateX: dirSign * (0.5 - p) * travel },
        { scale: 1 - 0.12 * touch },
      ],
    };
  });

  // Cards read the same eased progress as the hand.
  const progress = clock;

  // Rendered inline so it only covers the listing area it is mounted in.
  return (
    <View style={styles.backdrop}>
      <Pressable
        accessibilityLabel="Dismiss swipe tutorial"
        style={styles.fill}
        onPress={onDismiss}
      />
      <View style={styles.panel}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <View style={styles.stage}>
          {cardIndexes.map((index) => (
            <MiniCard
              key={index}
              index={index}
              progress={progress}
              isStack={isStack}
            />
          ))}

          <Animated.View
            style={[styles.hand, handStyle]}
            pointerEvents="none"
            renderToHardwareTextureAndroid
            shouldRasterizeIOS
          >
            <Text style={styles.handIcon}>👆</Text>
          </Animated.View>
        </View>

        <View style={styles.arrows}>
          <Ionicons name="chevron-back" size={18} color="#A3A3A3" />
          <Text style={styles.arrowsText}>Swipe left or right</Text>
          <Ionicons name="chevron-forward" size={18} color="#A3A3A3" />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onGotIt ?? onDismiss}
          style={styles.button}
        >
          <Text style={styles.buttonText}>Got it</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Explicit offsets: `StyleSheet.absoluteFill(Object)` is deprecated / removed in
// newer React Native, and when it is undefined the overlay falls back into the
// normal flow and squeezes the listing (the Android bug).
const FILL = {
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
};

const styles = StyleSheet.create({
  fill: FILL,
  backdrop: {
    ...FILL,
    zIndex: 50,
    elevation: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    paddingHorizontal: 24,
  },
  panel: {
    width: "100%",
    maxWidth: 290,
    alignItems: "center",
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 16,
    // No dimmed backdrop, so lift the panel off the page with a shadow instead.
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#171717",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 16,
    color: "#737373",
    textAlign: "center",
  },
  stage: {
    marginTop: 10,
    height: 140,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  miniCard: {
    position: "absolute",
    top: 8,
    // Explicit anchor — Android doesn't reliably centre absolute children.
    left: "50%",
    marginLeft: -CARD_WIDTH / 2,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    backgroundColor: "#FAFAFA",
    padding: 7,
    gap: 6,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  miniImage: {
    height: 50,
    borderRadius: 7,
    backgroundColor: "#E5E5E5",
  },
  miniLine: {
    height: 7,
    width: "85%",
    borderRadius: 4,
    backgroundColor: "#E5E5E5",
  },
  miniButton: {
    marginTop: "auto",
    height: 12,
    borderRadius: 6,
    backgroundColor: PRIMARY,
    opacity: 0.8,
  },
  hand: {
    position: "absolute",
    // Above the stacked cards (their zIndex goes up to 8).
    zIndex: 20,
    top: 62,
    left: "50%",
    marginLeft: -22,
  },
  handIcon: {
    fontSize: 44,
    lineHeight: 48,
    textShadowColor: "rgba(0,0,0,0.25)",
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 2 },
  },
  arrows: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  arrowsText: {
    fontSize: 12,
    color: "#737373",
  },
  button: {
    marginTop: 12,
    alignSelf: "stretch",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: PRIMARY,
    paddingVertical: 10,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#171717",
  },
});