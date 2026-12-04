import * as clientService from "./client.service.js";
import { ResponseStore } from "../../utils/responseStore.js";
import {
  parseBody,
  SendClientEmailOtpSchema,
  UpdateClientProfileSchema,
} from "./client.validation.js";

/**
 * GET /api/v1/client/profile
 */
export async function getClientProfile(req, res, next) {
  try {
    const { entity_id } = req.user;
    const profile = await clientService.getClientProfile(entity_id);
    return ResponseStore.ok(res, { profile });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/client/profile/email-otp
 * Sends OTP to the new email after checking it is not used by another client.
 */
export async function sendProfileEmailOtp(req, res, next) {
  try {
    const { entity_id } = req.user;
    const { email } = parseBody(SendClientEmailOtpSchema, req.body);
    const result = await clientService.sendProfileEmailOtp(entity_id, email);
    return ResponseStore.otpSent(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/client/profile
 * Updates name / profile photo; email change requires email_otp from the OTP flow.
 */
export async function updateClientProfile(req, res, next) {
  try {
    const { entity_id } = req.user;
    const payload = parseBody(UpdateClientProfileSchema, req.body);
    const profile = await clientService.updateClientProfile(entity_id, payload);
    return ResponseStore.ok(res, { profile });
  } catch (err) {
    
    next(err);
  }
}

/**
 * POST /api/v1/client/profile/photo
 * Multipart field name: `photo`
 */
export async function uploadClientProfilePhoto(req, res, next) {
  try {
    const { entity_id } = req.user;
    const profile = await clientService.uploadClientProfilePhoto(
      entity_id,
      req.file,
    );
    return ResponseStore.ok(res, { profile });
  } catch (err) {
    console.log(err);
    next(err);
  }
}
