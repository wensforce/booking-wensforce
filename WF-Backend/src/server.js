/**
 * server.js
 * Entry point — loads environment, creates the HTTP server, starts listening.
 * dotenv/config MUST be the very first import so every subsequent module
 * sees the env vars it needs.
 */

import { env } from "./config/env.js";
import { isSmtpConfigured } from "./config/mail.js";
import app from "./app.js";

const PORT = env.PORT;
const HOST = env.HOST;

const server = app.listen(PORT, HOST, () => {
  console.log(`🚀  Wens Force API running on http://${HOST}:${PORT}`);
  if (HOST === "0.0.0.0") {
    console.log(`    Accessible from other devices at http://<your-local-ip>:${PORT}`);
  }
  console.log(
    isSmtpConfigured()
      ? "Email OTP mailer ready"
      : "Email OTP mailer is not configured",
  );
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function shutdown(signal) {
  console.log(`\n${signal} received — shutting down gracefully`);
  server.close(() => {
    console.log("HTTP server closed");
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
