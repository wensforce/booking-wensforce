import { AppError, ErrorCodes } from "../../../utils/AppError.js";
import * as carService from "./car.service.js";

/**
 * @param {unknown} value
 * @returns {string}
 */
function readQuery(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * GET /cars/:category/:sub_category?city=&page=
 * Approved cars for one catalog pair in one city (`cars.city`).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function listCars(req, res) {
  const page = Math.max(1, Number(readQuery(req.query.page)) || 1);
  const data = await carService.listCars({
    category: readQuery(req.params.category),
    sub_category: readQuery(req.params.sub_category),
    city: readQuery(req.query.city),
    page,
  });
  return res.json(data);
}

/**
 * GET /cars/cities?category=&sub_category=
 * Cities that have approved real cars. Same `{ cities: string[] }` shape as bodyguards.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function getCarCities(req, res) {
  const data = await carService.getCarCities({
    category: readQuery(req.query.category),
    sub_category: readQuery(req.query.sub_category),
  });
  return res.json(data);
}

/**
 * GET /cars/guest?category=&sub_category=&page=
 * Approved dummy cars for signed-out visitors. City is ignored.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function listGuestCars(req, res) {
  const page = Math.max(1, Number(readQuery(req.query.page)) || 1);
  const data = await carService.listGuestCars({
    category: readQuery(req.query.category),
    sub_category: readQuery(req.query.sub_category),
    page,
  });
  return res.json(data);
}

/**
 * GET /cars/:category/:sub_category/:id
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function getCar(req, res) {
  const data = await carService.getCar({
    category: readQuery(req.params.category),
    sub_category: readQuery(req.params.sub_category),
    id: readQuery(req.params.id),
  });
  return res.json(data);
}

/**
 * GET /cars/admin/filters?catalog=real|dummy
 * Same shape as bodyguard admin filters. Cars have no type.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function getCarFilterOptions(req, res) {
  const data = await carService.getCarFilterOptions(req.query.catalog);
  return res.json(data);
}

/**
 * GET /cars/admin?q=&city=&category=&sub_category=&vendor_name=&page=
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function listAdminCars(req, res) {
  const data = await carService.listAdminCars({
    q: readQuery(req.query.q),
    name: readQuery(req.query.name),
    id: readQuery(req.query.id),
    city: readQuery(req.query.city),
    category: readQuery(req.query.category),
    sub_category: readQuery(req.query.sub_category),
    vendor_name: readQuery(req.query.vendor_name),
    page: readQuery(req.query.page),
  });
  return res.json(data);
}

/**
 * GET /cars/dummy?q=&city=&category=&sub_category=&vendor_name=&page=
 * Cars whose Identifier is dummy.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
/**
 * POST /cars/admin/:catalog
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function createAdminCar(req, res) {
  const data = await carService.createAdminCar(req.params.catalog, req.body);
  return res.status(201).json(data);
}

/**
 * PATCH /cars/admin/:catalog/:id
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function updateAdminCar(req, res) {
  const data = await carService.updateAdminCar(
    req.params.catalog,
    readQuery(req.params.id),
    req.body,
  );
  return res.json(data);
}

/**
 * POST /cars/admin/:catalog/:id/photos?slot=photo|gallery
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function uploadAdminCarPhoto(req, res) {
  const file = req.file;
  if (!file) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "No file uploaded");
  }
  if (!file.mimetype?.startsWith("image/")) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "File must be an image");
  }
  const data = await carService.setAdminCarPhoto(
    req.params.catalog,
    readQuery(req.params.id),
    file.buffer,
    req.query.slot,
  );
  return res.json(data);
}

/**
 * DELETE /cars/admin/:catalog/:id
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function deleteAdminCar(req, res) {
  const data = await carService.deleteAdminCar(req.params.catalog, readQuery(req.params.id));
  return res.json(data);
}

/**
 * DELETE /cars/admin/:catalog/:id/photos?slot=photo|gallery&key=
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function deleteAdminCarPhoto(req, res) {
  const data = await carService.clearAdminCarPhoto(
    req.params.catalog,
    readQuery(req.params.id),
    req.query.slot,
    req.query.key,
  );
  return res.json(data);
}

export async function listDummyCars(req, res) {
  const data = await carService.listDummyCars({
    q: readQuery(req.query.q),
    name: readQuery(req.query.name),
    id: readQuery(req.query.id),
    city: readQuery(req.query.city),
    category: readQuery(req.query.category),
    sub_category: readQuery(req.query.sub_category),
    vendor_name: readQuery(req.query.vendor_name),
    page: readQuery(req.query.page),
  });
  return res.json(data);
}
