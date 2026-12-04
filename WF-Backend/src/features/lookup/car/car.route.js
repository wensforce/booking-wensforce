import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../../middleware/authenticate.js";
import { asyncHandler } from "../../../middleware/auth.middleware.js";
import {
  requireClientRole,
  requireEntityType,
} from "../../../middleware/stageGuard.js";
import * as carController from "./car.controller.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

/** GET /cars/admin/filters?catalog=real|dummy — cities, vendors, categories, and sub-categories. */
router.get(
  "/admin/filters",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.getCarFilterOptions),
);

/** POST /cars/admin/:catalog — create one real or dummy car. */
router.post(
  "/admin/:catalog",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.createAdminCar),
);

/** PATCH /cars/admin/:catalog/:id — edit one real or dummy car. */
router.patch(
  "/admin/:catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.updateAdminCar),
);

/** DELETE /cars/admin/:catalog/:id — remove one real or dummy car. */
router.delete(
  "/admin/:catalog/:id",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.deleteAdminCar),
);

/** POST /cars/admin/:catalog/:id/photos?slot=photo|gallery — S3 upload into photo_key or images_key. */
router.post(
  "/admin/:catalog/:id/photos",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  upload.single("photo"),
  asyncHandler(carController.uploadAdminCarPhoto),
);

/** DELETE /cars/admin/:catalog/:id/photos?slot=photo|gallery&key= */
router.delete(
  "/admin/:catalog/:id/photos",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.deleteAdminCarPhoto),
);

/** GET /cars/admin — every car for an admin. Registered before the catalog params. */
router.get(
  "/admin",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.listAdminCars),
);

/** GET /cars/dummy — cars with Identifier dummy. Registered before the catalog params. */
router.get(
  "/dummy",
  authenticate,
  requireEntityType("client"),
  requireClientRole("admin"),
  asyncHandler(carController.listDummyCars),
);

/** GET /cars/guest?category=&sub_category=&page= — approved dummy cars, any city. */
router.get("/guest", asyncHandler(carController.listGuestCars));

/** GET /cars/cities?category=&sub_category= — cities that have approved real cars. */
router.get("/cities", asyncHandler(carController.getCarCities));

/** GET /cars/:category/:sub_category?city= — approved cars in that catalog pair and city. */
router.get("/:category/:sub_category", asyncHandler(carController.listCars));

/** GET /cars/:category/:sub_category/:id — one approved car in that pair. */
router.get("/:category/:sub_category/:id", asyncHandler(carController.getCar));

export default router;
