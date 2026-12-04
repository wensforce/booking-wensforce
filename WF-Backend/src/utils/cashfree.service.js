// utils/cashfree.service.js
import { env } from "../config/env.js";
import AppError from "./AppError.js";

// ─── Client config ────────────────────────────────────────────────────────────

const BASE_URL =
  env.CASHFREE_ENV === "production"
    ? "https://api.cashfree.com/verification"
    : "https://sandbox.cashfree.com/verification";

const headers = () => ({
  "Content-Type": "application/json",
  "x-client-id": env.CASHFREE_APP_ID,
  "x-client-secret": env.CASHFREE_SECRET_KEY,
  "x-api-version": "2023-08-01",
});

// ─── Internal helper ──────────────────────────────────────────────────────────

async function cashfreePost(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new AppError(
      data.message ?? `Cashfree error on ${path}`,
      res.status === 422 ? 400 : res.status,
      "CASHFREE_ERROR",
    );
  }

  return data;
}

// ─── Driving License ──────────────────────────────────────────────────────────

/**
 * Verify a driving license via Cashfree Verification Suite.
 *
 * Called during stage-7 certificate upload when skill slug = 'driving_skills'.
 * The response is returned to the caller — service decides what to do with it.
 *
 * @param {string} licenseNumber  DL number from extra_details.license_number
 * @param {string} dob            Guard's date of birth — 'YYYY-MM-DD'
 * @returns {Promise<{
 *   name: string,
 *   dob: string,
 *   address: string,
 *   vehicle_classes: string[],
 *   validity: { non_transport: string, transport: string },
 *   status: string
 * }>}
 */
export async function verifyDrivingLicense(licenseNumber, dob) {
  return cashfreePost("/driving-license", { id_number: licenseNumber, dob });
}

// ─── Bank (penny drop) ────────────────────────────────────────────────────────
// Used in kyc.service.js — stage 1 KYC

/**
 * Verify bank account via Cashfree penny drop.
 *
 * @param {string} accountNumber
 * @param {string} ifsc
 * @returns {Promise<{ account_status: string, name_at_bank: string }>}
 */
export async function verifyBankAccount(accountNumber, ifsc) {
  return cashfreePost("/bank-account/sync", {
    bank_account: accountNumber,
    ifsc,
  });
}

// ─── PAN ─────────────────────────────────────────────────────────────────────
// Used in kyc.service.js — stage 2 KYC

/**
 * Verify PAN card via Cashfree.
 *
 * @param {string} panNumber  e.g. 'ABCDE1234F'
 * @returns {Promise<{ name: string, status: string }>}
 */
export async function verifyPan(panNumber) {
  return cashfreePost("/pan", { pan: panNumber });
}

// ─── Aadhaar (OTP-less name + address check) ──────────────────────────────────
// Used in kyc.service.js — stage 3 KYC
// Cashfree provides name + address from Aadhaar for matching — no OTP needed.

/**
 * Fetch Aadhaar details for name + address match.
 *
 * @param {string} aadhaarNumber  12-digit Aadhaar number
 * @returns {Promise<{ name: string, address: object, status: string }>}
 */
export async function verifyAadhaar(aadhaarNumber) {
  return cashfreePost("/aadhar", { aadhaar_number: aadhaarNumber });
}
