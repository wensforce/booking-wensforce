import {
  createCatalogEntry,
  deleteCatalogEntry,
  getCatalog,
  getProfileOptions,
  updateCatalogMedia,
} from "./product.controller.js";
import { Router } from "express";
import { asyncHandler } from "../../middleware/auth.middleware.js";
import { authenticate } from "../../middleware/authenticate.js";
import {
  requireClientRole,
  requireEntityType,
} from "../../middleware/stageGuard.js";

const router = Router();

router.get("/catalog", asyncHandler(getCatalog));

/** GET /catalog/options?product= — category and sub-category choices for a product. */
router.get("/catalog/options", asyncHandler(getProfileOptions));

/** POST /catalog — admin creates a category or sub-category. */
router.post(
  "/catalog",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(createCatalogEntry),
);

/** PATCH /catalog/:id — admin edits photos and active status. */
router.patch(
  "/catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(updateCatalogMedia),
);

/** DELETE /catalog/:id — admin deletes a category with no profiles. */
router.delete(
  "/catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(deleteCatalogEntry),
);

/*
 * Per-slice routes. Disabled; the app loads the tree from GET /catalog.
 *
 * router.get("/products", asyncHandler(getProducts));
 * router.get("/categories/:productId", asyncHandler(getCategories));
 * router.get("/sub-categories/:categoryId", asyncHandler(getSubCategories));
 */

export default router;
