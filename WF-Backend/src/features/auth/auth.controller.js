
import * as otpService from "../otp/otp.service.js"
import * as authService from "./auth.service.js";
import * as creditService from "../credits/credit.service.js";

import {

  parseBody,

  SendOtpSchema,

  VerifyOtpSchema,

  SaveLocationSchema,
  ReverseGeocodeQuerySchema,

} from "./auth.validation.js";

import { checkAccountBlocking } from "../../middleware/auth.middleware.js";

import { ResponseStore } from "../../utils/responseStore.js";
import { getCountries, getStates, getCities } from "./auth.redis.js";
import { reverseGeocodeCoordinates } from "./auth.geocode.js";
import { assertNationalPhone } from "./phoneNumber.js";
import {
  clearRefreshCookie,
  readRefreshToken,
  setRefreshCookie,
} from "../../utils/refreshCookie.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";

function publicUser(user) {
  return {
    id: user.id,
    user_type: user.entity_type,
    ...(user.current_stage != null && { current_stage: user.current_stage }),
    is_new_user: Boolean(user.is_new_user),
    ...(user.entity_type === "client"
      ? { role: user.role === "admin" ? "admin" : "client" }
      : {}),
  };
}

function tokenResponse(tokens, user) {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    access_token: tokens.accessToken,
    ...(user ? { user: publicUser(user) } : {}),
  };
}
// ─── Route handlers ───────────────────────────────────────────────────────────



/**

 * POST /auth/send-otp

 *

 * Generates an OTP, stores it in Redis, then dispatches via SMS + WhatsApp.

 * Rate limiting (cooldown / lockout) is enforced inside otpService.sendOtp.

 */

export async function sendOtp(req, res, next) {

  try {

    const {

      phone,

      country_code,

      user_type,

      device_type,

      device_id,

      device_label,

    } = parseBody(SendOtpSchema, req.body);

    assertNationalPhone(country_code, phone);

    await checkAccountBlocking(user_type, phone, country_code);



    const result = await otpService.sendOtp(phone, country_code);



    return ResponseStore.otpSent(res, { expires_in: result.expiresIn });

  } catch (err) {

    next(err);

  }

}



/**

 * POST /api/v1/auth/verify-otp

 *

 * Issues an access token and a refresh token for this browser or phone.
 * Other logins on the same account are left in place.

 */

export async function verifyOtp(req, res, next) {

  try {

    const {

      phone,

      otp,

      user_type,

      country_code,

      initial_credits,

      accepted_terms,

    } = parseBody(VerifyOtpSchema, req.body);

    assertNationalPhone(country_code, phone);

    await checkAccountBlocking(user_type, phone, country_code);

    const existingUser =
      user_type === "client"
        ? await authService.findUserByPhone(user_type, phone)
        : null;
    const isNewClient = user_type === "client" && !existingUser;
    const acceptedTerms = accepted_terms === true;

    if (isNewClient && !acceptedTerms) {
      await otpService.verifyOtp(phone, otp, country_code);
      await otpService.markClientTermsPending(phone);

      return ResponseStore.termsAcceptanceRequired(res, {
        requires_terms_acceptance: true,
      });
    }

    if (isNewClient) {
      const termsGranted = await otpService.consumeClientTermsPending(phone);
      if (!termsGranted) {
        await otpService.verifyOtp(phone, otp, country_code);
      }
    } else {
      await otpService.verifyOtp(phone, otp, country_code);
    }



    const user = await authService.createOrFetchUser(user_type, {

      phone,

      countryCode: country_code,

    });



    const tokens = await authService.issueLoginTokens(user);
    setRefreshCookie(res, tokens.refreshToken);

    if (user.is_new_user) {
      if (user_type === "client") {
        await creditService.initializeCredits(user.id, initial_credits);
        await authService.createLead(phone, country_code);
      }

      return ResponseStore.createUserSuccess(res, tokenResponse(tokens, user));
    }

    return ResponseStore.verifySuccess(res, tokenResponse(tokens, user));

  } catch (err) {

    next(err);

  }

}



/**

 * PUT /api/v1/auth/location

 */

export async function saveLocation(req, res, next) {

  try {

    const { city, state, country, pincode } = parseBody(

      SaveLocationSchema,

      req.body,

    );

    const { entity_id, entity_type } = req.user;



    const location = await authService.saveUserLocation(

      entity_type,

      entity_id,

      { city, state, country, pincode },

    );



    return ResponseStore.locationSaved(res, { location });

  } catch (err) {

    next(err);

  }

}







/**
 * POST /api/v1/auth/refresh-token
 * Rotates the refresh token for this browser or phone only.
 */
export async function refreshToken(req, res, next) {
  try {
    const presented = readRefreshToken(req);
    if (!presented) {
      return next(new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token required"));
    }

    const tokens = await authService.rotateRefreshToken(presented);
    setRefreshCookie(res, tokens.refreshToken);
    return ResponseStore.ok(res, tokenResponse(tokens));
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/logout
 * Removes this browser or phone only. Other logins stay active.
 */
export async function logout(req, res, next) {
  try {
    const presented = readRefreshToken(req);
    if (!presented) {
      return next(new AppError(401, ErrorCodes.UNAUTHORIZED, "Refresh token required"));
    }

    await authService.revokeRefreshToken(
      req.user.entity_type,
      req.user.entity_id,
      presented,
    );
    clearRefreshCookie(res);
    return ResponseStore.logoutSuccess(res);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/auth/me
 * Current account. The app calls this on launch to restore login state.
 */
export async function getMe(req, res, next) {
  try {
    const { entity_id, entity_type } = req.user;
    const user = await authService.findUserById(entity_type, entity_id);
    if (!user) {
      return next(new AppError(404, ErrorCodes.NOT_FOUND, "User not found"));
    }

    return ResponseStore.ok(res, {
      user: {
        id: user.id,
        user_type: entity_type,
        ...(user.current_stage != null && { current_stage: user.current_stage }),
        ...(entity_type === "client"
          ? { role: user.role === "admin" ? "admin" : "client" }
          : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}


/**
 * GET /api/v1/auth/countries
 *
 * Returns the full list of country names for location pickers (e.g. before
 * PUT /auth/location). Results are cached in Redis after the first upstream fetch.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 *
 * @example Success response `200`
 * ```json
 * {
 *   "success": true,
 *   "message": "Success",
 *   "countries": ["India", "United States", "..."]
 * }
 * ```
 */
/**
 * GET /api/v1/auth/reverse-geocode?lat=&lon=
 *
 * Reverse-geocodes GPS coordinates for web onboarding (browser Nominatim calls fail).
 */
export const getReverseGeocodeApi = async (req, res, next) => {
  try {
    const { lat, lon } = parseBody(ReverseGeocodeQuerySchema, req.query);
    const address = await reverseGeocodeCoordinates(lat, lon);
    return ResponseStore.ok(res, { address });
  } catch (err) {
    next(err);
  }
};

export const getCountriesApi = async (req, res, next) => {
  try {
    const countries = await getCountries();
    return ResponseStore.ok(res, { countries });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/auth/states/:country
 *
 * Returns state / province names for the given country. The `:country` path
 * segment must match a name from GET /auth/countries (e.g. `"India"`).
 *
 * @param {import('express').Request<{ country: string }>} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 *
 * @example Success response `200`
 * ```json
 * {
 *   "success": true,
 *   "message": "Success",
 *   "states": ["Maharashtra", "Karnataka", "..."]
 * }
 * ```
 */
export const getStatesApi = async (req, res, next) => {
  try {
    const { country } = req.params;
    const states = await getStates(country);
    return ResponseStore.ok(res, { states });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/auth/cities/:country/:state
 *
 * Returns city names for the given country and state. Both path segments must
 * match values from the countries and states lookup endpoints.
 *
 * @param {import('express').Request<{ country: string; state: string }>} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 *
 * @example Success response `200`
 * ```json
 * {
 *   "success": true,
 *   "message": "Success",
 *   "cities": ["Mumbai", "Pune", "..."]
 * }
 * ```
 */
export const getCitiesApi = async (req, res, next) => {
  try {
    const { country, state } = req.params;
    const cities = await getCities(country, state);
    return ResponseStore.ok(res, { cities });
  } catch (err) {
    next(err);
  }
};


