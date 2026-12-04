import { ClientDao } from "../../dao/ClientDAO.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { normalizeClientEmail } from "./client.validation.js";
import {
  sendEmailChangeOtp,
  verifyEmailChangeOtp,
} from "../otp/client.email-otp.service.js";
import {
  getSignedUrl,
  s3Keys,
  uploadToS3,
} from "../onboarding/guard/shared/s3.service.js";

const clientDao = new ClientDao();

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

/**
 * @param {string|null|undefined} stored
 * @returns {Promise<string|null>}
 */
async function resolveProfilePhotoForResponse(stored) {
  if (!stored?.trim()) return null;
  const value = stored.trim();
  if (/^https?:\/\//i.test(value)) return value;
  return getSignedUrl(value);
}

/**
 * @param {import("@prisma/client").Client} client
 * @returns {Promise<import("./client.types.js").ClientProfile>}
 */
async function toClientProfile(client) {
  return {
    id: client.id,
    first_name: client.first_name,
    last_name: client.last_name,
    email: client.email,
    profile_photo_url: await resolveProfilePhotoForResponse(
      client.profile_photo_url,
    ),
    country_code: client.country_code,
    phone: client.phone,
    city: client.city,
    state: client.state,
    country: client.country,
    pincode: client.pincode,
    status: client.status,
    role: client.role === "admin" ? "admin" : "client",
  };
}

/**
 * @param {string} clientId
 * @returns {Promise<import("./client.types.js").ClientProfile>}
 */
export async function getClientProfile(clientId) {
  if (!clientId) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Logged in user not found",
    );
  }

  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  return toClientProfile(client);
}

/**
 * @param {string} clientId
 * @param {Express.Multer.File} file
 * @returns {Promise<import("./client.types.js").ClientProfile>}
 */
export async function uploadClientProfilePhoto(clientId, file) {
  if (!file?.buffer?.length) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Profile photo file is required",
    );
  }
  
  if (!IMAGE_MIMES.has(file.mimetype)) {
    throw new AppError(
      400,
      ErrorCodes.VALIDATION_ERROR,
      "Profile photo must be a JPEG, PNG, or WebP image",
    );
  }

  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  const keyPrefix = s3Keys.clientProfile(clientId);
  const s3Key = await uploadToS3(
    file.buffer,
    file.mimetype,
    keyPrefix,
    "profile",
  );
  

  const updated = await clientDao.updateClientById(clientId, {
    profile_photo_url: s3Key,
  });

  return toClientProfile(updated);
}

/**
 * @param {string} clientId
 * @param {string} rawEmail
 * @returns {Promise<{ expires_in: number }>}
 */
export async function sendProfileEmailOtp(clientId, rawEmail) {
  const email = normalizeClientEmail(rawEmail);
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  if (client.email && normalizeClientEmail(client.email) === email) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "This email is already on your profile",
    );
  }

  const existing = await clientDao.findClientByEmail(email);
  if (existing && existing.id !== clientId) {
    throw new AppError(
      409,
      ErrorCodes.CONFLICT,
      "This email is already registered to another account",
    );
  }

  const { expiresIn } = await sendEmailChangeOtp(email);
  return { expires_in: expiresIn };
}

/**
 * @param {string} clientId
 * @param {{
 *   first_name?: string,
 *   last_name?: string,
 *   profile_photo_url?: string|null,
 *   email?: string,
 *   email_otp?: string,
 * }} payload
 * @returns {Promise<import("./client.types.js").ClientProfile>}
 */
export async function updateClientProfile(clientId, payload) {
  const client = await clientDao.findClientById(clientId);
  if (!client) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Client not found");
  }

  /** @type {import("@prisma/client").Prisma.ClientUpdateInput} */
  const data = {};

  if (payload.first_name !== undefined) {
    data.first_name = payload.first_name;
  }
  if (payload.last_name !== undefined) {
    data.last_name = payload.last_name;
  }
  if (payload.profile_photo_url !== undefined) {
    data.profile_photo_url = payload.profile_photo_url;
  }

  if (payload.email !== undefined) {
    const email = normalizeClientEmail(payload.email);
    const currentEmail = client.email
      ? normalizeClientEmail(client.email)
      : null;

    if (currentEmail !== email) {
      if (!payload.email_otp) {
        throw new AppError(
          400,
          ErrorCodes.VALIDATION_ERROR,
          "email_otp is required when changing email",
          { field: "email_otp" },
        );
      }

      const existing = await clientDao.findClientByEmail(email);
      if (existing && existing.id !== clientId) {
        throw new AppError(
          409,
          ErrorCodes.CONFLICT,
          "This email is already registered to another account",
        );
      }

      await verifyEmailChangeOtp(email, payload.email_otp);
      data.email = email;
    }
  }

  const updated = await clientDao.updateClientById(clientId, data);
  return toClientProfile(updated);
}
