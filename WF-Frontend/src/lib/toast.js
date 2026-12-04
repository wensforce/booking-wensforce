import Toast, { BaseToast, ErrorToast } from "react-native-toast-message";
import { themeColors } from "./theme";

/**
 * @param {import("react-native-toast-message").BaseToastProps} props
 * @returns {import("react").ReactElement}
 */
function SuccessToast(props) {
  return (
    <BaseToast
      {...props}
      style={{ borderLeftColor: "#F5B400", backgroundColor: themeColors.surface }}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      text1Style={{ fontSize: 15, fontWeight: "600", color: themeColors.foreground }}
      text2Style={{ fontSize: 13, color: themeColors.muted }}
    />
  );
}

/**
 * @param {import("react-native-toast-message").BaseToastProps} props
 * @returns {import("react").ReactElement}
 */
function ThemedErrorToast(props) {
  return (
    <ErrorToast
      {...props}
      style={{ borderLeftColor: "#EF4444", backgroundColor: themeColors.surface }}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      text1Style={{ fontSize: 15, fontWeight: "600", color: themeColors.foreground }}
      text2Style={{ fontSize: 13, color: themeColors.muted }}
    />
  );
}

/**
 * Custom toast appearance config.
 *
 * Used by the root `<Toast config={toastConfig} />` in `_layout.js`.
 *
 * @type {import("react-native-toast-message").ToastConfig}
 */
export const toastConfig = {
  success: (props) => <SuccessToast {...props} />,
  error: (props) => <ThemedErrorToast {...props} />,
};

export default Toast;
