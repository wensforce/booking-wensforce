import { useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import Logo from "../../assets/images/wens-force-logo.svg";
import { getResponsiveSize } from "../../lib/responsiveSize";

/**
 * Responsive WensForce brand logo rendered as an inline SVG component.
 *
 * Size is derived from the current window dimensions unless an explicit
 * `size` is provided. Defaults suit the Get Started screen; pass smaller
 * ratios (e.g. login) via props.
 *
 * @param {object} props
 * @param {number} [props.size] - Fixed logo size in px; skips responsive calculation when set.
 * @param {number} [props.minSize=96] - Minimum logo size in px.
 * @param {number} [props.maxSize=176] - Maximum logo size in px.
 * @param {number} [props.widthRatio=0.42] - Fraction of content width used for sizing.
 * @param {number} [props.heightRatio=0.14] - Fraction of screen height used for sizing.
 * @param {string} [props.className=""] - Additional NativeWind classes for the wrapper.
 * @returns {import("react").ReactElement}
 */
export default function WensForceLogo({
  size,
  minSize = 96,
  maxSize = 176,
  widthRatio = 0.42,
  heightRatio = 0.14,
  className = "",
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

  return (
    <View
      style={{ width: resolvedSize, height: resolvedSize }}
      className={`items-center justify-center ${className}`}
      accessibilityRole="image"
      accessibilityLabel="Wensforce logo"
    >
      <Logo width={resolvedSize} height={resolvedSize} {...props} />
    </View>
  );
}
