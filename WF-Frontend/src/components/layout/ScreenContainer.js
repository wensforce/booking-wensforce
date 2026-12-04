import { View } from "react-native";
import { wideContentColumnStyle } from "../../lib/useIsWideAppLayout";

/**
 * Screen wrapper for web layouts.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children
 * @param {string} [props.className=""]
 * @param {"auth" | "app"} [props.variant="auth"]
 * @param {boolean} [props.transparent=false]
 * @param {boolean} [props.edgeToEdge=false]
 * @param {boolean} [props.fullWidth=false] - Wide home: centered 70% column (not viewport-full)
 * @param {boolean} [props.compactPage=false] - Phone / iPad home: full-width up to tablet max
 * @param {boolean} [props.nestedCompact=false]
 * @param {string} [props.shellBackground] - Full-width backdrop (e.g. home side gutters)
 * @param {import("react-native").ViewStyle} [props.nestedInsetStyle]
 * @param {import("react-native").ViewStyle} [props.innerStyle]
 * @returns {import("react").ReactElement}
 */
export const HOME_SHELL_BACKGROUND = "#ffffff";

export default function ScreenContainer({
  children,
  className = "",
  variant = "auth",
  transparent = false,
  edgeToEdge = false,
  fullWidth = false,
  compactPage = false,
  nestedCompact = false,
  shellBackground,
  nestedInsetStyle,
  innerStyle,
}) {
  const widthClass = nestedCompact || edgeToEdge
    ? "mx-auto h-full w-full max-w-6xl"
    : compactPage
      ? "mx-auto h-full w-full max-w-[840px] px-4"
    : variant === "app"
      ? "mx-auto h-full w-full max-w-6xl px-8"
      : "mx-auto h-full w-full max-w-[480px] px-6";

  const outerShellClass =
    shellBackground != null
      ? ""
      : transparent
        ? "bg-transparent"
        : "bg-background";

  const innerClassName = fullWidth
    ? `min-h-0 flex-1 ${className}`
    : `min-h-0 w-full flex-1 ${widthClass} ${className}`;

  return (
    <View
      className={`min-h-0 w-full flex-1 ${outerShellClass}`}
      style={
        shellBackground != null
          ? { backgroundColor: shellBackground }
          : undefined
      }
    >
      <View
        className={innerClassName}
        style={
          fullWidth
            ? { ...wideContentColumnStyle(), ...(nestedInsetStyle ?? {}), ...(innerStyle ?? {}) }
            : nestedCompact
              ? { ...(nestedInsetStyle ?? {}), ...(innerStyle ?? {}) }
              : innerStyle
        }
      >
        {children}
      </View>
    </View>
  );
}
