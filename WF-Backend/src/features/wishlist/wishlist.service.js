import { WishlistDao } from "../../dao/WishlistDAO.js";
import { ProductDao } from "../../dao/ProductDAO.js";
import { BodyguardDAO } from "../../dao/BodyguardDAO.js";
import { CarDao } from "../../dao/CarDAO.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { requireOwnerId } from "../../utils/ownerId.js";
import { decodeCarPackages } from "../bookings/carPackage.js";
import * as bookingService from "../bookings/booking.service.js";
import { readGst } from "../../utils/gst.js";

const wishlistDao = new WishlistDao();
const productDao = new ProductDao();
const bodyguardDao = new BodyguardDAO();
const carDao = new CarDao();

/**
 * @param {string} id
 * @param {"product"|"category"|"sub_category"} type
 * @param {string} label
 */
async function loadActiveCatalogRow(id, type, label) {
  const row = await productDao.findById("productCategory", id);
  if (!row || !row.is_active || row.type !== type) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, `${label} not found`);
  }
  return row;
}

/**
 * @param {unknown} options
 * @param {string} key
 * @returns {string}
 */
function optionId(options, key) {
  if (!options || typeof options !== "object" || Array.isArray(options)) return "";
  const id = /** @type {Record<string, unknown>} */ (options)[key];
  return typeof id === "string" ? id.trim() : "";
}

/**
 * GST choice the wishlist bill uses. Checkout reads the same columns on the product.
 *
 * @param {object|null|undefined} record
 * @returns {{ mode: "cgst_sgst"|"igst", rate: string }|null}
 */
function clientGst(record) {
  if (!record) return null;
  const gst = readGst(record);
  if (!gst.mode || gst.invalid) return null;
  return { mode: gst.mode, rate: gst.rate };
}

/**
 * @param {object} item
 * @param {{ bodyguard?: { codename?: string|null, cgst?: unknown, sgst?: unknown, igst?: unknown }, car?: { car_name?: string|null, brand_name?: string|null, car_model?: string|null, photo_key?: string|null, cgst?: unknown, sgst?: unknown, igst?: unknown } }} [extra]
 */
function toClientItem(item, extra = {}) {
  const { category, sub_category, ...rest } = item;
  /** @type {Record<string, unknown>} */
  const options = {};
  let name = "Wishlist item";
  let imageKey = null;
  const catalogLabel = [category?.name, sub_category?.name].filter(Boolean).join(" · ");
  let label = catalogLabel || name;

  const bookableId = rest.entity_id || rest.product_id;
  if (rest.product_type === "bodyguard" && bookableId) {
    options.bodyguard_id = bookableId;
    const codename =
      typeof extra.bodyguard?.codename === "string" ? extra.bodyguard.codename.trim() : "";
    if (codename) {
      options.bodyguard_name = codename;
      name = codename;
    }
  }

  if ((rest.product_type === "car" || rest.product_type === "car-booking") && bookableId) {
    options.car_id = bookableId;
    if (rest.hours && rest.km) {
      options.package_key = `${rest.hours}hr_${rest.km}km`;
      options.package_label = `${rest.hours} hrs · ${rest.km} km`;
    }
    if (extra.car?.car_name) name = extra.car.car_name;
    if (extra.car?.photo_key) imageKey = extra.car.photo_key;
    const carLabel = [extra.car?.brand_name, extra.car?.car_model].filter(Boolean).join(" · ");
    if (carLabel) label = carLabel;
  }

  const product =
    rest.product_type === "bodyguard"
      ? extra.bodyguard
      : rest.product_type === "car" || rest.product_type === "car-booking"
        ? extra.car
        : null;

  return {
    ...rest,
    options,
    snapshot: { name, image_key: imageKey, label },
    gst: clientGst(product),
  };
}

/**
 * @param {object[]} items
 */
async function presentItems(items) {
  const bodyguardIds = [
    ...new Set(
      items
        .filter((item) => item.product_type === "bodyguard" && (item.entity_id || item.product_id))
        .map((item) => item.entity_id || item.product_id),
    ),
  ];
  const carIds = [
    ...new Set(
      items
        .filter(
          (item) =>
            (item.product_type === "car" || item.product_type === "car-booking") &&
            (item.entity_id || item.product_id),
        )
        .map((item) => item.entity_id || item.product_id),
    ),
  ];

  const [codenameRows, cars] = await Promise.all([
    bodyguardIds.length ? bodyguardDao.findCodenamesByIds(bodyguardIds) : [],
    carIds.length ? carDao.findSummariesByIds(carIds) : [],
  ]);

  /** @type {Map<string, object>} */
  const bodyguardById = new Map(codenameRows.map((row) => [row.id, row]));
  /** @type {Map<string, object>} */
  const carById = new Map(cars.map((car) => [car.id, car]));

  return items.map((item) =>
    toClientItem(item, {
      bodyguard: bodyguardById.get(item.entity_id || item.product_id),
      car: carById.get(item.entity_id || item.product_id),
    }),
  );
}

/**
 * Adds a line to the signed-in client's wishlist.
 * `product_type` and `product_id` are the booking entity type and entity id.
 *
 * @param {string} clientId
 * @param {import("zod").infer<typeof import("./wishlist.validation.js").AddWishlistItemSchema>} payload
 */
export async function addProduct(clientId, payload) {
  const isCar = Boolean(payload.pickup_address);
  const bodyguardId = optionId(payload.options, "bodyguard_id");

  /** @type {{ id: string, slug: string, name?: string }|null} */
  let catalogProduct = null;
  if (!isCar) {
    catalogProduct = await loadActiveCatalogRow(payload.product_id, "product", "Product");
  } else {
    catalogProduct = await productDao.findProductByKey("car-booking");
  }

  let category = null;
  if (payload.category_id) {
    category = await loadActiveCatalogRow(payload.category_id, "category", "Category");
    if (catalogProduct && category.parent_id !== catalogProduct.id) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "Category does not belong to this product",
      );
    }
  }

  let subCategory = null;
  if (payload.sub_category_id) {
    subCategory = await loadActiveCatalogRow(
      payload.sub_category_id,
      "sub_category",
      "Sub-category",
    );
    if (!category || subCategory.parent_id !== category.id) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "Sub-category does not belong to this category",
      );
    }
  }

  const wishlist = await wishlistDao.getOrCreateByClientId(clientId);
  if (!catalogProduct?.id) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Product not found");
  }
  /** @type {"car"|"bodyguard"|string} */
  let productType = catalogProduct.slug ?? "bodyguard";
  /** @type {string|null} */
  let entityId = null;

  /** @type {{ hours: number, km: number, price: number, key: string }|null} */
  let carPackage = null;
  if (isCar) {
    if (!payload.drop_address || !payload.hours || !payload.km) {
      throw new AppError(
        400,
        ErrorCodes.VALIDATION_ERROR,
        "A car wishlist item needs hours, km, pickup address, and drop address",
      );
    }
    const [car] = await carDao.findSummariesByIds([payload.product_id]);
    if (!car || car.status !== "approved") {
      throw new AppError(409, ErrorCodes.CONFLICT, "This car is not available to save");
    }
    const packageKey = `${payload.hours}hr_${payload.km}km`;
    carPackage = decodeCarPackages(car.pricing).find((pkg) => pkg.key === packageKey) ?? null;
    if (!carPackage) {
      throw new AppError(400, ErrorCodes.VALIDATION_ERROR, "Choose a valid car package");
    }
    productType = "car";
    entityId = car.id;
  } else if (bodyguardId) {
    productType = "bodyguard";
    entityId = bodyguardId;
  }

  const duplicate = await wishlistDao.findDuplicateItem(wishlist.id, {
    productId: catalogProduct.id,
    entityId,
  });
  if (duplicate) {
    throw new AppError(
      409,
      ErrorCodes.CONFLICT,
      "This product is already in your wishlist",
    );
  }

  const bookingStart = payload.booking_start ?? null;
  const bookingEnd =
    payload.booking_end ??
    (carPackage && bookingStart
      ? new Date(bookingStart.getTime() + carPackage.hours * 60 * 60 * 1000)
      : null);
  const location = (payload.location || payload.pickup_address || "").slice(0, 255) || null;

  const item = await wishlistDao.createItem({
    wishlist: { connect: { id: wishlist.id } },
    product_type: productType,
    product: { connect: { id: catalogProduct.id } },
    entity_id: entityId,
    ...(category ? { category: { connect: { id: category.id } } } : {}),
    ...(subCategory
      ? { sub_category: { connect: { id: subCategory.id } } }
      : {}),
    type: payload.type ?? null,
    quantity: 1,
    unit_price: carPackage ? carPackage.price : (payload.unit_price ?? null),
    hours: carPackage ? carPackage.hours : (payload.hours ?? null),
    km: carPackage ? carPackage.km : (payload.km ?? null),
    booking_start: bookingStart,
    booking_end: bookingEnd,
    location,
    pickup_address: payload.pickup_address ?? null,
    drop_address: payload.drop_address ?? null,
    notes: payload.notes ?? null,
  });

  const [presented] = await presentItems([
    {
      ...item,
      category: category ? { name: category.name } : null,
      sub_category: subCategory ? { name: subCategory.name } : null,
    },
  ]);
  return presented;
}

/**
 * Wishlist lines for the signed-in client. An empty list when they have no wishlist yet.
 *
 * @param {string} clientId
 * @returns {Promise<{ wishlist_id: string|null, items: object[] }>}
 */
export async function getWishlistItems(clientId) {
  clientId = requireOwnerId(clientId);
  const wishlist = await wishlistDao.findWithItemsByClientId(clientId);
  const items = wishlist?.items ?? [];
  return {
    wishlist_id: wishlist?.id ?? null,
    items: await presentItems(items),
  };
}

/**
 * Sets the quantity on one line in the signed-in client's wishlist.
 *
 * @param {string} clientId
 * @param {string} itemId
 * @param {number} quantity
 */
export async function updateItemQuantity(clientId, itemId, quantity) {
  const item = await wishlistDao.findItemForClient(clientId, itemId);
  if (!item) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Wishlist item not found");
  }

  return wishlistDao.updateItemQuantity(item.id, quantity);
}

/** product_type values that can be checked out. They match Booking.entity_type. */
const BOOKABLE_PRODUCT_TYPES = new Set(["bodyguard", "car", "car-booking"]);

/**
 * Maps every wishlist line into its own pending booking, under one Payment.
 * Unbookable lines are skipped and returned in `failed`. Cashfree checkout
 * uses the payment's `paymentSessionId`; verify / webhook then sets those
 * bookings to confirmed or leaves them pending.
 *
 * @param {string} clientId
 * @returns {Promise<{
 *   bookings: object[],
 *   failed: { item_id: string, message: string }[],
 *   checkout: object|null,
 * }>}
 */
export async function checkoutAll(clientId) {
  const wishlist = await wishlistDao.findWithItemsByClientId(clientId);
  const items = wishlist?.items ?? [];
  if (items.length === 0) {
    throw new AppError(400, ErrorCodes.BAD_REQUEST, "Your wishlist is empty");
  }

  const ready = [];
  const failed = [];

  for (const item of await presentItems(items)) {
    try {
      ready.push(buildCheckoutLine(item));
    } catch (error) {
      failed.push({
        item_id: item.id,
        message:
          error instanceof AppError
            ? error.message
            : "This wishlist item cannot be checked out",
      });
    }
  }

  if (ready.length === 0) {
    return { bookings: [], failed, checkout: null };
  }

  const { bookings, checkout } =
    await bookingService.createPendingBookingsWithPayment(clientId, ready);

  return { bookings, failed, checkout };
}

/**
 * @param {import("@prisma/client").WishlistItem} item
 */
function buildCheckoutLine(item) {
  const entityType = item.product_type === "car-booking" ? "car" : item.product_type;
  const storedEntityId =
    typeof item.entity_id === "string" && item.entity_id.trim()
      ? item.entity_id
      : item.product_id;
  const entityId = typeof storedEntityId === "string" ? storedEntityId.trim() : "";
  if (!BOOKABLE_PRODUCT_TYPES.has(item.product_type) || !entityId) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "This wishlist item cannot be checked out",
    );
  }

  const isCar = entityType === "car";
  if (isCar && (!item.pickup_address || !item.drop_address || !item.hours || !item.km)) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "This car is missing its package or addresses",
    );
  }

  const unitPrice = item.unit_price ?? 0;
  const days = item.quantity ?? 1;
  const amount = unitPrice * days;
  if (!Number.isInteger(unitPrice) || unitPrice <= 0 || !Number.isInteger(amount) || amount <= 0) {
    throw new AppError(
      400,
      ErrorCodes.BAD_REQUEST,
      "This item is priced on request and cannot be paid online",
    );
  }

  return {
    entity_type: entityType,
    entity_id: entityId,
    currency: "INR",
    amount: unitPrice,
    days,
    hours: item.hours ?? undefined,
    package_key: isCar ? `${item.hours}hr_${item.km}km` : undefined,
    pickup_address: item.pickup_address ?? undefined,
    drop_address: item.drop_address ?? undefined,
    booking_start: item.booking_start ?? undefined,
    booking_end: item.booking_end ?? undefined,
    wishlist_item_id: item.id,
    product_type: item.product_type,
    details: {
      location: item.location,
      notes: item.notes,
      pickup_address: item.pickup_address,
      drop_address: item.drop_address,
      package_key: isCar ? `${item.hours}hr_${item.km}km` : undefined,
      snapshot: item.snapshot,
    },
  };
}

/**
 * Removes one line from the signed-in client's wishlist.
 *
 * @param {string} clientId
 * @param {string} itemId
 * @returns {Promise<{ item_id: string }>}
 */
export async function removeProduct(clientId, itemId) {
  const item = await wishlistDao.findItemForClient(clientId, itemId);
  if (!item) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, "Wishlist item not found");
  }

  await wishlistDao.deleteItem(item.id);
  return { item_id: item.id };
}
