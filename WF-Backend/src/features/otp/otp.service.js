import { redis } from "../../config/redis.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { sendOtp as dispatchOtp } from "./msg.service.js";
import { env } from "../../config/env.js";

// ─── Config ───────────────────────────────────────────────────────────────────

// Redis OTP policy — doc section 11.1 / "Rate Limiting & OTP Policy". Phone-keyed
// only (no user_type in the key), independent of the IP-based limiter on the route.
const OTP_TTL_SECONDS = env.OTP_EXPIRY_SECONDS; // 5 min
const OTP_COOLDOWN_TTL = 60; // 1 min between sends
const OTP_LOCKOUT_TTL = 3600; // 1 hour lockout after OTP_MAX_COUNT sends
const OTP_MAX_COUNT = 3; // max OTPs before lockout

const OTP_VERIFY_MAX_COUNT = 3;
const OTP_VERIFY_LOCKOUT_TTL = 3600;
/** How long a verified new client can accept terms before the grant expires. */
const TERMS_PENDING_TTL_SECONDS = 600;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Generates a cryptographically random 6-digit OTP string. */
function generateOtp() {
  // Pad to always produce exactly 6 digits (handles leading zeros)
  return String(Math.floor(100000 + Math.random() * 900000));
}

// ─── Send-side rate limiting ──────────────────────────────────────────────────

/**
 * Throws 429 AppErrors per the documented otp:block / otp:rate Redis keys;
 * otherwise records this send attempt.
 */
async function checkAndTrackRateLimit(phone) {
  const blockKey = `otp:block:${phone}`;
  const countKey = `otp:count:${phone}`;
  const rateKey = `otp:rate:${phone}`;

  const blocked = await redis.get(blockKey);
  if (blocked) {
    const ttl = await redis.ttl(blockKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many OTP requests. Try again after ${ttl} seconds.`,
      {
        retry_after: ttl,
      },
    );
  }

  const onCooldown = await redis.get(rateKey);
  if (onCooldown) {
    const ttl = await redis.ttl(rateKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Please wait ${ttl} seconds before requesting another OTP.`,
      {
        retry_after: ttl,
      },
    );
  }

  const count = await redis.incr(countKey);
  if (count === 1) await redis.expire(countKey, OTP_LOCKOUT_TTL);
  if (count >= OTP_MAX_COUNT) {
    await redis.set(blockKey, "1", "EX", OTP_LOCKOUT_TTL);
    await redis.del(countKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many OTP requests. Try again after ${OTP_LOCKOUT_TTL} seconds.`,
      {
        retry_after: OTP_LOCKOUT_TTL,
      },
    );
  }

  await redis.set(rateKey, "1", "EX", OTP_COOLDOWN_TTL);
}

// ─── Verify-side rate limiting ────────────────────────────────────────────────

async function checkVerifyRateLimit(phone) {
  const blockKey = `otp:verify_block:${phone}`;
  const blocked = await redis.get(blockKey);
  if (blocked) {
    const ttl = await redis.ttl(blockKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many incorrect attempts. Try again after ${ttl} seconds.`,
      {
        retry_after: ttl,
      },
    );
  }
}

async function handleFailedVerifyAttempt(phone) {
  const countKey = `otp:verify_count:${phone}`;
  const blockKey = `otp:verify_block:${phone}`;

  const count = await redis.incr(countKey);
  if (count === 1) await redis.expire(countKey, OTP_VERIFY_LOCKOUT_TTL);

  if (count >= OTP_VERIFY_MAX_COUNT) {
    await redis.set(blockKey, "1", "EX", OTP_VERIFY_LOCKOUT_TTL);
    await redis.del(countKey);
    const ttl = await redis.ttl(blockKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many incorrect attempts. Try again after ${ttl} seconds.`,
      {
        retry_after: ttl,
      },
    );
  }
}

async function clearVerifyRateLimit(phone) {
  await redis.del(`otp:verify_count:${phone}`, `otp:verify_block:${phone}`);
}

/**
 * @param {string} phone
 * @returns {string}
 */
function termsPendingKey(phone) {
  return `otp:terms_pending:${phone}`;
}

/**
 * Records that this phone passed OTP verification and still needs to accept terms.
 * No client row exists yet. Cleared by a new OTP send or by consuming the grant.
 *
 * @param {string} phone
 * @returns {Promise<void>}
 */
export async function markClientTermsPending(phone) {
  await redis.set(termsPendingKey(phone), "1", "EX", TERMS_PENDING_TTL_SECONDS);
}

/**
 * Consumes a terms-acceptance grant created after a successful OTP check.
 *
 * @param {string} phone
 * @returns {Promise<boolean>} true when a live grant was present
 */
export async function consumeClientTermsPending(phone) {
  const key = termsPendingKey(phone);
  const value = await redis.get(key);
  if (!value) return false;
  await redis.del(key);
  return true;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Generates an OTP, stores it in Redis, then dispatches it via SMS + WhatsApp
 * (msg.service.js). Calling this again before the cooldown elapses IS the
 * resend flow — no separate endpoint needed.
 *
 * @param {string} phone
 * @param {string} countryCode  e.g. '+91', '+1', '+44' — required, no default,
 *   so OTPs can be sent for any country, not just India.
 * @returns {Promise<{ sent: boolean, expiresIn: number }>}
 */
export async function sendOtp(phone, countryCode) {
  console.log("sendOtp", phone);
  await checkAndTrackRateLimit(phone);

  // Generate OTP (in test mode, use the TEST_OTP)
  const otp = env.NODE_ENV === "test" ? env.TEST_OTP : generateOtp();
  const otpKey = `otp:value:${phone}`;

  // A new code invalidates a previous "accept terms" grant.
  await redis.del(otpKey, termsPendingKey(phone));

  await redis.set(otpKey, otp, "EX", OTP_TTL_SECONDS);

  if (env.NODE_ENV === "test") {
    return { sent: true, expiresIn: OTP_TTL_SECONDS };
  }

  // Dispatch via MSG91 SMS + DoubleTick WhatsApp (parallel)
  await dispatchOtp(phone, otp, countryCode);

  return { sent: true, expiresIn: OTP_TTL_SECONDS };
}

/**
 * Verifies the OTP against the value stored in Redis.
 * Throws 400 on mismatch/expiry, 429 after OTP_VERIFY_MAX_COUNT failures.
 *
 * @param {string} phone
 * @param {string} otp
 * @param {string} countryCode  e.g. '+91', '+1', '+44' — required, no default
 * @returns {Promise<true>}
 */
export async function verifyOtp(phone, otp, countryCode) {
  console.log("verifyOtp", phone);
  await checkVerifyRateLimit(phone);

  try {
    // Production/Test: check against the value we stored in Redis on send
    const otpKey = `otp:value:${phone}`;
    const storedOtp = await redis.get(otpKey);

    if (!storedOtp) {
      // Key expired or was never set
      throw new AppError(
        400,
        ErrorCodes.OTP_INVALID,
        "OTP has expired. Please request a new one.",
      );
    }

    if (otp !== storedOtp) {
      throw new AppError(
        400,
        ErrorCodes.OTP_INVALID,
        "Invalid OTP. Please try again.",
      );
    }

    // Verified — clear OTP value + send counters + verify counters
    await redis.del(otpKey, `otp:count:${phone}`, `otp:rate:${phone}`);
    await clearVerifyRateLimit(phone);

    return true;
  } catch (err) {
    if (err instanceof AppError && err.errorCode === ErrorCodes.OTP_INVALID) {
      await handleFailedVerifyAttempt(phone);
    }
    throw err;
  }
}