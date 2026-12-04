import { Linking } from "react-native";

/**
 * Support WhatsApp number (digits, country code included).
 * Set `EXPO_PUBLIC_WHATSAPP_NUMBER` in the frontend `.env`.
 *
 * @returns {string}
 */
export function getSupportWhatsAppNumber() {
  const raw = process.env.EXPO_PUBLIC_WHATSAPP_NUMBER;
  return typeof raw === "string" ? raw.replace(/\D/g, "") : "";
}

/** Default message for the header Help action. */
export const SUPPORT_WHATSAPP_MESSAGE = "Need assistance";

/**
 * Opens the support WhatsApp chat on wa.me.
 *
 * @param {string} [message]
 * @returns {Promise<void>}
 */
export async function openSupportWhatsApp(message = SUPPORT_WHATSAPP_MESSAGE) {
  await sendWhatsAppMessage(getSupportWhatsAppNumber(), message);
}

/**
 * Opens WhatsApp with a prefilled message.
 * `https://wa.me/${number}?text=${encodeURIComponent(message)}`
 *
 * @param {string} number
 * @param {string} message
 * @returns {Promise<void>}
 */
export async function sendWhatsAppMessage(number, message) {
  const digits = String(number ?? "").replace(/\D/g, "");
  if (!digits) {
    throw new Error("WhatsApp number is not configured.");
  }

  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  await Linking.openURL(url);
}
