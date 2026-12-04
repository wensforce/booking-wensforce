import { randomUUID } from "crypto";
import { env } from "../config/env.js";

const DOUBLETICK_API_URL =
  "https://public.doubletick.io/whatsapp/message/template";
const DOUBLETICK_NAMED_API_URL =
  "https://public.doubletick.io/v2/whatsapp/message/template";

/**
 * @param {unknown} phone
 * @returns {string|null}
 */
function normalizePhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length >= 10) return `+${digits}`;
  return null;
}

/**
 * WhatsApp rejects empty values, newlines, tabs, and more than 4 consecutive spaces.
 *
 * @param {unknown} value
 * @returns {string}
 */
function cleanPlaceholder(value) {
  const text = String(value ?? "")
    .replace(/[\u202f\u00a0]/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
  return text || "-";
}

/**
 * Sends one DoubleTick WhatsApp template.
 * Same payload as the client helper in `wens-force-frontend/src/utils/whatsapp-notification.js`.
 *
 * Positional templates take a list of values. Named templates, such as
 * `{{customer_name}}`, take an object whose keys are those variable names.
 *
 * @param {object} input
 * @param {string} input.to
 * @param {string} input.templateName
 * @param {Array<string|number>|Record<string, string|number>} [input.templateParams]
 * @returns {Promise<{ success: boolean, messageId?: string, data?: object, error?: string }>}
 */
export async function sendWhatsAppTemplate({
  to,
  templateName,
  templateParams = [],
}) {
  try {
    const apiToken = env.DOUBLETICK_API_KEY;
    const botNumber = env.DOUBLETICK_BOT_NUMBER;
    if (!apiToken || !botNumber) {
      throw new Error("Missing WhatsApp API credentials");
    }

    const normalizedPhone = normalizePhone(to);
    if (!normalizedPhone) {
      throw new Error(`Invalid phone number: ${to}`);
    }

    const named = !Array.isArray(templateParams);
    const placeholders = named
      ? Object.entries(templateParams).map(([key, value]) => ({
          [key]: cleanPlaceholder(value),
        }))
      : templateParams.map(cleanPlaceholder);

    const payload = {
      messages: [
        {
          content: {
            language: "en",
            templateData: {
              body: {
                placeholders,
              },
            },
            templateName,
          },
          from: botNumber,
          to: normalizedPhone,
        },
      ],
    };

    const response = await fetch(named ? DOUBLETICK_NAMED_API_URL : DOUBLETICK_API_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        Authorization: apiToken,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    const results = Array.isArray(data?.messages) ? data.messages : [];
    const failedMessage = results.find((item) => {
      const status = String(item?.status ?? "").toUpperCase();
      return status === "FAILED" || item?.error || item?.errorMessage;
    });
    const accepted = results.find((item) => {
      const status = String(item?.status ?? "").toUpperCase();
      return status === "SENT" || status === "ENQUEUED";
    });
    if (!response.ok || failedMessage || !accepted) {
      const message =
        (typeof failedMessage?.errorMessage === "string" && failedMessage.errorMessage) ||
        (typeof failedMessage?.error === "string" && failedMessage.error) ||
        (typeof failedMessage?.message === "string" && failedMessage.message) ||
        (typeof data?.message === "string" && data.message) ||
        (typeof data?.error === "string" && data.error) ||
        "Failed to send WhatsApp message";
      console.error("WhatsApp API Error:", message);
      return { success: false, error: message, data };
    }

    return {
      success: true,
      messageId: accepted.messageId || data?.messageId || data?.message_id,
      data,
    };
  } catch (error) {
    console.error(
      "WhatsApp API Error:",
      error instanceof Error ? error.message : error,
    );
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send WhatsApp message",
    };
  }
}

/**
 * Digits only, with country code. A 10-digit mobile becomes 91XXXXXXXXXX.
 *
 * @param {string|null|undefined} countryCode
 * @param {string|null|undefined} phone
 * @returns {string|null}
 */
function whatsappDigits(countryCode, phone) {
  const digits = `${countryCode ?? ""}${phone ?? ""}`.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11) return digits;
  return null;
}

/**
 * Sends `wf_client_app_booking_invoice`. The PDF is the template header.
 *
 * Body placeholders, in order: first name, booking id, invoice number, amount.
 *
 * @param {object} input
 * @param {string} input.countryCode
 * @param {string} input.phone
 * @param {string} input.mediaUrl
 * @param {string} input.filename
 * @param {string[]} input.placeholders
 * @returns {Promise<{ success: true, data: object }>}
 */
export async function sendBookingInvoiceTemplate({
  countryCode,
  phone,
  mediaUrl,
  filename,
  placeholders,
}) {
  const apiToken = env.DOUBLETICK_API_KEY;
  const botNumber = env.DOUBLETICK_BOT_NUMBER;
  if (!apiToken || !botNumber) {
    throw new Error("Missing WhatsApp API credentials");
  }

  const to = whatsappDigits(countryCode, phone);
  if (!to) {
    throw new Error("A valid phone number is required to send the invoice");
  }

  const payload = {
    messages: [
      {
        from: botNumber,
        to,
        messageId: randomUUID(),
        content: {
          language: "en",
          templateName: "wf_client_app_booking_invoice",
          templateData: {
            header: {
              type: "DOCUMENT",
              mediaUrl,
              filename,
            },
            body: {
              placeholders: placeholders.map(cleanPlaceholder),
            },
          },
        },
      },
    ],
  };

  const response = await fetch(env.DOUBLETICK_API_URL, {
    method: "POST",
    headers: {
      Authorization: apiToken,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  const failedMessage = Array.isArray(data?.messages)
    ? data.messages.find((item) => {
        const status = String(item?.status ?? "").toUpperCase();
        return status === "FAILED" || item?.error || item?.errorMessage;
      })
    : null;

  if (!response.ok || failedMessage) {
    console.error("WhatsApp invoice response:", response.status, data);
    const message =
      (typeof failedMessage?.errorMessage === "string" && failedMessage.errorMessage) ||
      (typeof failedMessage?.error === "string" && failedMessage.error) ||
      (typeof data?.message === "string" && data.message) ||
      "Failed to send the invoice on WhatsApp";
    throw new Error(message);
  }

  return { success: true, data };
}
