import { Router } from "express";
import {
  sendOtp,
  verifyOtp,
  refreshToken,
  logout,
  getMe,
  saveLocation,
  getCountriesApi,
  getStatesApi,
  getCitiesApi,
  getReverseGeocodeApi,
} from "./auth.controller.js";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";

const router = Router();

router.post("/send-otp", asyncHandler(sendOtp));
router.post("/verify-otp", asyncHandler(verifyOtp));
router.post("/login", asyncHandler(verifyOtp));
router.post("/refresh-token", asyncHandler(refreshToken));

router.get("/me", authenticate, asyncHandler(getMe));
router.put("/location", authenticate, asyncHandler(saveLocation));

router.get("/countries", authenticate, asyncHandler(getCountriesApi));
router.get("/states/:country", authenticate, asyncHandler(getStatesApi));
router.get("/cities/:country/:state", authenticate, asyncHandler(getCitiesApi));
router.get("/reverse-geocode", authenticate, asyncHandler(getReverseGeocodeApi));

router.post("/logout", authenticate, asyncHandler(logout));

export default router;
