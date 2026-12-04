import "dotenv/config";

// helper functions
const required = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const optional = (key, fallback = undefined) => {
  return process.env[key] ?? fallback;
};

export const env = {
  // ── Server ─────────────────────────────────────────────
  PORT: Number(process.env.PORT ?? 3000),
  HOST: process.env.HOST ?? "0.0.0.0",
  NODE_ENV: process.env.NODE_ENV || "development",

  // ── Database / Redis ───────────────────────────────────
  DATABASE_URL: process.env.DATABASE_URL,
  REDIS_HOST: process.env.REDIS_HOST,
  REDIS_PORT: Number(process.env.REDIS_PORT),
  REDIS_PASSWORD: process.env.REDIS_PASSWORD,

  // ── JWT / sessions ─────────────────────────────────────
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_REFRESH_EXPIRES_IN: optional("JWT_REFRESH_EXPIRES_IN", "30d"),
  ACCESS_TOKEN_SECRET: optional(
    "ACCESS_TOKEN_SECRET",
    process.env.JWT_ACCESS_SECRET,
  ),
  REFRESH_TOKEN_SECRET: optional(
    "REFRESH_TOKEN_SECRET",
    process.env.JWT_REFRESH_SECRET,
  ),
  ACCESS_TOKEN_EXPIRY: optional("ACCESS_TOKEN_EXPIRY", "1h"),
  REFRESH_TOKEN_EXPIRY: optional(
    "REFRESH_TOKEN_EXPIRY",
    optional("JWT_REFRESH_EXPIRES_IN", "30d"),
  ),

  // ── OTP / Testing ──────────────────────────────────────
  OTP_EXPIRY_SECONDS: Number(process.env.OTP_EXPIRY_SECONDS || 300),
  TEST_OTP: process.env.TEST_OTP || "123456",

  // ── SMS Providers ──────────────────────────────────────
  MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
  MSG91_SMS_TEMPLATE_ID: process.env.MSG91_SMS_TEMPLATE_ID,
  MSG91_SMS_API_URL: process.env.MSG91_SMS_API_URL,

  DOUBLETICK_API_KEY: process.env.DOUBLETICK_API_KEY,
  DOUBLETICK_BOT_NUMBER: optional("DOUBLETICK_BOT_NUMBER", ""),
  DOUBLETICK_TEMPLATE_NAME: process.env.DOUBLETICK_TEMPLATE_NAME,
  DOUBLETICK_API_URL: optional(
    "DOUBLETICK_API_URL",
    "https://public.doubletick.io/whatsapp/message/template",
  ),

  // ── AWS S3 ─────────────────────────────────────────────
  AWS_REGION: required("AWS_REGION"),
  AWS_ACCESS_KEY_ID: required("AWS_ACCESS_KEY_ID"),
  AWS_SECRET_ACCESS_KEY: required("AWS_SECRET_ACCESS_KEY"),
  AWS_S3_BUCKET: required("AWS_S3_BUCKET"),

  // ── Cashfree ───────────────────────────────────────────
  CASHFREE_APP_ID: required("CASHFREE_APP_ID"),
  CASHFREE_SECRET_KEY: required("CASHFREE_SECRET_KEY"),
  CASHFREE_ENV: optional("CASHFREE_ENV", "sandbox"),
  FRONTEND_URL: optional("FRONTEND_URL", "http://localhost:8081"),

  // ── SMTP (client email OTP) ────────────────────────────
  SMTP_HOST: optional("SMTP_HOST", ""),
  SMTP_PORT: Number(optional("SMTP_PORT", "587")),
  SMTP_USER: optional("SMTP_USER", optional("MAIL_USER", "")),
  SMTP_PASS: optional("SMTP_PASS", optional("MAIL_PASS", "")),
  MAIL_FROM: optional("MAIL_FROM", ""),

  ALLOWED_ORIGINS: [
    ...new Set(
      [
        ...(optional("ALLOWED_ORIGINS", "") ?? "").split(","),
        optional("FRONTEND_URL", ""),
      ]
        .map((origin) => (typeof origin === "string" ? origin.trim() : ""))
        .filter(Boolean),
    ),
  ],
};

export default env;
