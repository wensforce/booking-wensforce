import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import BubbleBufferLoader from "../components/layout/BubbleBufferLoader";

/**
 * Frosts the current screen from `startNavigation` until the next page is
 * showing (this screen loses focus) or until `stopNavigation` is called.
 *
 * @returns {{
 *   isNavigating: boolean;
 *   startNavigation: () => void;
 *   stopNavigation: () => void;
 *   BufferOverlay: import("react").ReactElement | null;
 * }}
 */
export function useNavigationBufferLoader() {
  const [isNavigating, setIsNavigating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setIsNavigating(false);
      return () => {
        setIsNavigating(false);
      };
    }, []),
  );

  const startNavigation = useCallback(() => {
    setIsNavigating(true);
  }, []);

  const stopNavigation = useCallback(() => {
    setIsNavigating(false);
  }, []);

  const BufferOverlay = isNavigating ? (
    <BubbleBufferLoader overlay />
  ) : null;

  return {
    isNavigating,
    startNavigation,
    stopNavigation,
    BufferOverlay,
  };
}
