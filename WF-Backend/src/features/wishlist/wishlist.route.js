import { Router } from "express";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireEntityType } from "../../middleware/stageGuard.js";
import * as wishlistController from "./wishlist.controller.js";

const router = Router();

router.use(authenticate, requireEntityType("client"));

router.get("/", asyncHandler(wishlistController.getWishlistItems));
router.post("/items", asyncHandler(wishlistController.addProduct));
router.post("/checkout", asyncHandler(wishlistController.checkoutAll));
// PATCH /items/:itemId (quantity update) is intentionally disabled for now.
router.delete("/items/:itemId", asyncHandler(wishlistController.removeProduct));

export default router;
