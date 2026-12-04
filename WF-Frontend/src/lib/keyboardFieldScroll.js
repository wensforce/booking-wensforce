import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, Platform, ScrollView, TextInput, UIManager, View } from "react-native";

/**
 * @param {unknown} field
 * @param {(x: number, y: number, width: number, height: number) => void} callback
 */
function measureField(field, callback) {
  if (field && typeof field === "object" && typeof field.measureInWindow === "function") {
    field.measureInWindow(callback);
    return;
  }
  if (typeof field === "number" && typeof UIManager?.measureInWindow === "function") {
    UIManager.measureInWindow(field, callback);
  }
}

function readFocusedField() {
  const state = TextInput.State;
  if (!state) {
    return null;
  }
  if (typeof state.currentlyFocusedInput === "function") {
    return state.currentlyFocusedInput();
  }
  if (typeof state.currentlyFocusedField === "function") {
    return state.currentlyFocusedField();
  }
  return null;
}

/**
 * Scrolls the focused field to the vertical center of the space above the keyboard.
 * Extra bottom space is what makes that scroll possible for fields near the end.
 */
export function useKeyboardFieldScroll() {
  const scrollRef = useRef(null);
  const offsetRef = useRef(0);
  const keyboardTopRef = useRef(0);
  const windowHeightBeforeKeyboardRef = useRef(Dimensions.get("window").height);
  const [keyboardPadding, setKeyboardPadding] = useState(0);

  const revealFocusedField = useCallback(() => {
    const scroll = scrollRef.current;
    const keyboardTop = keyboardTopRef.current;
    const field = readFocusedField();
    if (!scroll?.scrollTo || keyboardTop <= 0 || !field) {
      return;
    }

    measureField(field, (_x, y, _width, height) => {
      const fieldCenter = y + height / 2;
      const targetCenter = keyboardTop / 2;
      const delta = fieldCenter - targetCenter;
      if (Math.abs(delta) < 8) {
        return;
      }
      scroll.scrollTo({
        y: Math.max(0, offsetRef.current + delta),
        animated: true,
      });
    });
  }, []);

  const showKeyboard = useCallback((visibleBottom) => {
    const windowHeight = Dimensions.get("window").height;
    const top = Math.max(120, Math.min(visibleBottom, windowHeight));
    keyboardTopRef.current = top;
    const covered = Math.max(0, windowHeight - top);
    setKeyboardPadding(covered + Math.round(top / 2));
  }, []);

  const hideKeyboard = useCallback(() => {
    keyboardTopRef.current = 0;
    windowHeightBeforeKeyboardRef.current = Dimensions.get("window").height;
    setKeyboardPadding(0);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") {
      const viewport = typeof window !== "undefined" ? window.visualViewport : null;
      if (!viewport) {
        return undefined;
      }
      const update = () => {
        const windowHeight = window.innerHeight;
        const visibleBottom = viewport.offsetTop + viewport.height;
        if (windowHeight - visibleBottom > 80) {
          showKeyboard(visibleBottom);
          return;
        }
        hideKeyboard();
      };
      viewport.addEventListener("resize", update);
      viewport.addEventListener("scroll", update);
      return () => {
        viewport.removeEventListener("resize", update);
        viewport.removeEventListener("scroll", update);
      };
    }

    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (event) => {
      const windowHeight = Dimensions.get("window").height;
      const keyboardHeight = event.endCoordinates?.height ?? 0;
      const shrunk = windowHeightBeforeKeyboardRef.current - windowHeight > 80;
      const screenTop = event.endCoordinates?.screenY;
      const overlayTop =
        typeof screenTop === "number" && screenTop > 0 && screenTop < windowHeight
          ? screenTop
          : windowHeight - keyboardHeight;
      showKeyboard(shrunk ? windowHeight : overlayTop);
    });
    const hide = Keyboard.addListener(hideEvent, hideKeyboard);
    return () => {
      show.remove();
      hide.remove();
    };
  }, [hideKeyboard, showKeyboard]);

  useEffect(() => {
    if (keyboardPadding <= 0) {
      return undefined;
    }
    const early = setTimeout(revealFocusedField, 80);
    const settled = setTimeout(revealFocusedField, 320);
    return () => {
      clearTimeout(early);
      clearTimeout(settled);
    };
  }, [keyboardPadding, revealFocusedField]);

  const onScroll = useCallback((event) => {
    offsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { scrollRef, keyboardPadding, onScroll };
}

/**
 * ScrollView that keeps the focused input centered in the space above the keyboard.
 * Works for compact screens and wide layouts. Drop a spacer after the children so
 * fields near the end can still reach the center.
 *
 * @param {import("react-native").ScrollViewProps} props
 */
export function KeyboardAwareScrollView({
  children,
  onScroll,
  keyboardShouldPersistTaps = "handled",
  scrollEventThrottle = 16,
  ...rest
}) {
  const { scrollRef, keyboardPadding, onScroll: trackScroll } = useKeyboardFieldScroll();

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      scrollEventThrottle={scrollEventThrottle}
      onScroll={(event) => {
        trackScroll(event);
        onScroll?.(event);
      }}
      {...rest}
    >
      {children}
      {keyboardPadding > 0 ? <View style={{ height: keyboardPadding }} /> : null}
    </ScrollView>
  );
}
