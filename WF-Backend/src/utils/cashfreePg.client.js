import { Cashfree, CFEnvironment } from "cashfree-pg";
import { env } from "../config/env.js";

const cfEnvironment =
  env.CASHFREE_ENV === "production"
    ? CFEnvironment.PRODUCTION
    : CFEnvironment.SANDBOX;

/** Singleton Cashfree PG client for orders, verify, and webhooks. */
export const cashfreePg = new Cashfree(
  cfEnvironment,
  env.CASHFREE_APP_ID,
  env.CASHFREE_SECRET_KEY,
);

export default cashfreePg;
