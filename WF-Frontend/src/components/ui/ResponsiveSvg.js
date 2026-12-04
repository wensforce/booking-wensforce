import { useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import { getResponsiveSize } from "../../lib/responsiveSize";

/**
 * Generic wrapper that renders any SVG component at a responsive size.
 *
 * @param {object} props
 * @param {import("react").ComponentType<{ width: number; height: number }>} props.source - SVG component to render.
 * @param {number} [props.size] - Fixed size in px; skips responsive calculation when set.
 * @param {number} [props.minSize=88] - Minimum size in px.
 * @param {number} [props.maxSize=168] - Maximum size in px.
 * @param {number} [props.widthRatio=0.42] - Fraction of content width used for sizing.
 * @param {number} [props.heightRatio=0.12] - Fraction of screen height used for sizing.
 * @param {string} [props.className=""] - Additional NativeWind classes for the wrapper.
 * @param {string} [props.accessibilityLabel="Image"] - Screen reader label.
 * @returns {import("react").ReactElement|null}
 */
export default function ResponsiveSvg({
  source: SvgComponent,
  size,
  minSize = 88,
  maxSize = 168,
  widthRatio = 0.42,
  heightRatio = 0.12,
  className = "",
  accessibilityLabel = "Image",
  ...props
}) {
  const { width, height } = useWindowDimensions();

  const resolvedSize = useMemo(() => {
    if (size) return size;

    return getResponsiveSize({
      width,
      height,
      minSize,
      maxSize,
      widthRatio,
      heightRatio,
    });
  }, [size, width, height, minSize, maxSize, widthRatio, heightRatio]);

  if (!SvgComponent) return null;

  return (
    <View
      style={{ width: resolvedSize, height: resolvedSize }}
      className={`items-center justify-center ${className}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <SvgComponent width={resolvedSize} height={resolvedSize} {...props} />
    </View>
  );
}
