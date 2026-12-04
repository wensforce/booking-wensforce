import { ScrollViewStyleReset } from "expo-router/html";

/**
 * Web-only HTML document shell.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children - Rendered app root.
 * @returns {import("react").ReactElement}
 */
export default function Root({ children }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: "#ffffff" }}>{children}</body>
    </html>
  );
}
