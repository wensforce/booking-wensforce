import nodemailer from "nodemailer";
import { env } from "./env.js";

/**
 * True when host, auth, and a From address are all set.
 *
 * @returns {boolean}
 */
export function isSmtpConfigured() {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && mailFrom());
}

/**
 * @returns {string}
 */
function mailFrom() {
  return env.MAIL_FROM || env.SMTP_USER || "";
}

let transporter;

/**
 * @returns {import("nodemailer").Transporter}
 */
function getTransporter() {
  if (!transporter) {
    const port = env.SMTP_PORT;
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

/**
 * @param {{ to: string, subject: string, text: string, html: string }} message
 * @returns {Promise<void>}
 */
export async function sendMail(message) {
  if (!isSmtpConfigured()) {
    throw new Error("SMTP is not configured");
  }

  await getTransporter().sendMail({
    from: mailFrom(),
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}
