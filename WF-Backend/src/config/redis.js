import Redis from "ioredis";
import { env } from "./env.js";

/**
 * Shared ioredis client.
 * Exported both as a named export (for ES-module destructuring imports)
 * and as the default export for backward-compat default imports.
 *
 *   import { redis } from '../config/redis.js';   // named  ✓
 *   import redis     from '../config/redis.js';   // default ✓
 */
export const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
});

redis.on("connect", () => {
  console.log("Redis connected");
});
redis.on("error", (err) => {
  console.log("Redis error:", err);
  if (env.NODE_ENV !== "test") {
    console.error("Redis error:", err.message);
  }
});

export default redis;
