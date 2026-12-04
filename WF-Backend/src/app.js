/**
 * app.js
 * Express application factory — registers middleware, routes, and the
 * centralised error handler.  server.js imports this and calls listen().
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import bodyguardRouter from './features/onboarding/guard/bodyguard/bodyguard.routes.js';
import authRoutes from "./features/auth/auth.routes.js";
import clientRoutes from "./features/client/client.routes.js";
import creditRoutes from "./features/credits/credit.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import bodyguardRoutes from "./features/lookup/bodyguard/bodyguard.route.js";
import carRoutes from "./features/lookup/car/car.route.js";
import securityGuardRoutes from "./features/lookup/security-guard/securityGuard.route.js";
import bookingRoutes from "./features/bookings/booking.route.js";
import { asyncHandler } from "./middleware/auth.middleware.js";
import { handlePaymentWebhook as handleBookingPaymentWebhook } from "./features/bookings/booking.controller.js";
import { handlePaymentWebhook as handleCreditPaymentWebhook } from "./features/credits/credit.controller.js";
import s3Routes from "./features/s3/s3.routes.js";
import productRoutes from "./features/product/product.routes.js";
import wishlistRoutes from "./features/wishlist/wishlist.route.js";
import { isAllowedOrigin, rejectCrossSiteMutation } from "./middleware/csrf.js";

const app = express();

// One proxy (Docker or a TLS load balancer) sits in front of production.
app.set("trust proxy", 1);

const publicDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public",
);
const indexHtml = path.join(publicDir, "index.html");
const hasFrontend = fs.existsSync(indexHtml);

// ── Security & body-parsing middleware ────────────────────────────────────────
// The Expo web build loads maps, payment, and image hosts. Helmet's default
// CSP and COEP block those, so they stay off when the UI is served from here.
app.use(
  helmet(
    hasFrontend
      ? {
          contentSecurityPolicy: false,
          crossOriginEmbedderPolicy: false,
        }
      : {},
  ),
);
app.use((req, res, next) => {
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin, req)) {
        callback(null, origin || true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })(req, res, next);
});

// Cashfree webhooks require the raw body for signature verification.
app.post(
  "/api/v1/bookings/webhook",
  express.raw({ type: "application/json" }),
  asyncHandler(handleBookingPaymentWebhook),
);

app.post(
  "/api/v1/credits/webhook",
  express.raw({ type: "application/json" }),
  asyncHandler(handleCreditPaymentWebhook),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(rejectCrossSiteMutation);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ── API routes ────────────────────────────────────────────────────────────────
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/client", clientRoutes);
app.use("/api/v1/credits", creditRoutes);
app.use('/api/v1/bodyguards', bodyguardRoutes);
app.use("/api/v1/cars", carRoutes);
app.use("/api/v1/security-guards", securityGuardRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/s3", s3Routes);
// Product catalog only — register after auth/client/bodyguards so those paths are never shadowed.
app.use("/api/v1", productRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);

// Built frontend (copied into public/ by the Docker image). API routes above
// stay first so /api/v1 is never served as a static file.
if (hasFrontend) {
  app.use(express.static(publicDir));
}

app.use("/api", (_req, res) => {
  res.status(404).json({
    success: false,
    error_code: "NOT_FOUND",
    message: "Route not found",
  });
});

if (hasFrontend) {
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
}

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error_code: "NOT_FOUND",
    message: "Route not found",
  });
});

// ── Centralised error handler (must be last, 4-arg signature) ─────────────────
app.use(errorHandler);

export default app;
