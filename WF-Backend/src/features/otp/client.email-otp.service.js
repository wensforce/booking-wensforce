import { redis } from "../../config/redis.js";
import { sendMail } from "../../config/mail.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { env } from "../../config/env.js";

const OTP_TTL_SECONDS = env.OTP_EXPIRY_SECONDS;
const OTP_COOLDOWN_TTL = 60;
const OTP_LOCKOUT_TTL = 3600;
const OTP_MAX_COUNT = 3;
const OTP_VERIFY_MAX_COUNT = 3;
const OTP_VERIFY_LOCKOUT_TTL = 3600;

/** @param {string} email Normalized email (lowercase). */
function redisIdentity(email) {
  return email;
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function checkAndTrackRateLimit(email) {
  const id = redisIdentity(email);
  const blockKey = `otp:email:block:${id}`;
  const countKey = `otp:email:count:${id}`;
  const rateKey = `otp:email:rate:${id}`;

  const blocked = await redis.get(blockKey);
  if (blocked) {
    const ttl = await redis.ttl(blockKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many OTP requests. Try again after ${ttl} seconds.`,
      { retry_after: ttl },
    );
  }

  const onCooldown = await redis.get(rateKey);
  if (onCooldown) {
    const ttl = await redis.ttl(rateKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Please wait ${ttl} seconds before requesting another OTP.`,
      { retry_after: ttl },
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
      { retry_after: OTP_LOCKOUT_TTL },
    );
  }

  await redis.set(rateKey, "1", "EX", OTP_COOLDOWN_TTL);
}

async function checkVerifyRateLimit(email) {
  const id = redisIdentity(email);
  const blockKey = `otp:email:verify_block:${id}`;
  const blocked = await redis.get(blockKey);
  if (blocked) {
    const ttl = await redis.ttl(blockKey);
    throw new AppError(
      429,
      ErrorCodes.OTP_RATE_LIMIT,
      `Too many incorrect attempts. Try again after ${ttl} seconds.`,
      { retry_after: ttl },
    );
  }
}

async function handleFailedVerifyAttempt(email) {
  const id = redisIdentity(email);
  const countKey = `otp:email:verify_count:${id}`;
  const blockKey = `otp:email:verify_block:${id}`;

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
      { retry_after: ttl },
    );
  }
}

async function clearVerifyRateLimit(email) {
  const id = redisIdentity(email);
  await redis.del(
    `otp:email:verify_count:${id}`,
    `otp:email:verify_block:${id}`,
  );
}

/**
 * @param {string} email
 * @param {string} otp
 * @returns {Promise<void>}
 */
async function deliverEmailOtp(email, otp) {
  const minutes = Math.max(1, Math.round(OTP_TTL_SECONDS / 60));
  const text = `Your Wens Force verification code is ${otp}. It expires in ${minutes} minutes.`;

  await sendMail({
    to: email,
    subject: "Your Wens Force verification code",
    text,
    html: `<p>Your Wens Force verification code is <strong>${otp}</strong>.</p><p>It expires in ${minutes} minutes.</p>`,
  });
}

/**
 * Stores a 6-digit OTP in Redis and emails it.
 *
 * @param {string} email Normalized email.
 * @returns {Promise<{ sent: boolean, expiresIn: number }>}
 */
export async function sendEmailChangeOtp(email) {
  await checkAndTrackRateLimit(email);

  const otp =
    env.NODE_ENV === "test" ? env.TEST_OTP : generateOtp();
  const otpKey = `otp:email:value:${redisIdentity(email)}`;

  await redis.del(otpKey);
  await redis.set(otpKey, otp, "EX", OTP_TTL_SECONDS);

  if (env.NODE_ENV === "test") {
    return { sent: true, expiresIn: OTP_TTL_SECONDS };
  }

  try {
    await deliverEmailOtp(email, otp);
  } catch (error) {
    await redis.del(otpKey, `otp:email:rate:${redisIdentity(email)}`);
    console.error(
      "[client email-otp] send failed",
      error instanceof Error ? error.message : error,
    );
    throw new AppError(
      502,
      ErrorCodes.OTP_SEND_FAILED,
      "Could not send the verification email. Try again.",
    );
  }

  return { sent: true, expiresIn: OTP_TTL_SECONDS };
}

/**
 * @param {string} email Normalized email.
 * @param {string} otp
 * @returns {Promise<true>}
 */
export async function verifyEmailChangeOtp(email, otp) {
  await checkVerifyRateLimit(email);

  const id = redisIdentity(email);
  const otpKey = `otp:email:value:${id}`;

  try {
    const storedOtp = await redis.get(otpKey);

    if (!storedOtp) {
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

    await redis.del(
      otpKey,
      `otp:email:count:${id}`,
      `otp:email:rate:${id}`,
    );
    await clearVerifyRateLimit(email);

    return true;
  } catch (err) {
    if (err instanceof AppError && err.errorCode === ErrorCodes.OTP_INVALID) {
      await handleFailedVerifyAttempt(email);
    }
    throw err;
  }
}
