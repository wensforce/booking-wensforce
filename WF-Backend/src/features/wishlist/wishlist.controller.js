import { ResponseStore } from "../../utils/responseStore.js";
import * as wishlistService from "./wishlist.service.js";
import {
  AddWishlistItemSchema,
  WishlistItemIdParamSchema,
  UpdateWishlistItemSchema,
  parseBody,
  parseParams,
} from "./wishlist.validation.js";

/**
 * GET /api/v1/wishlist
 */
export async function getWishlistItems(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const wishlist = await wishlistService.getWishlistItems(clientId);
    return ResponseStore.ok(res, wishlist);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/wishlist/items
 */
export async function addProduct(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const payload = parseBody(AddWishlistItemSchema, req.body);
    const item = await wishlistService.addProduct(clientId, payload);
    return ResponseStore.created(res, { item });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/wishlist/items/:itemId
 */
export async function updateItemQuantity(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { itemId } = parseParams(WishlistItemIdParamSchema, req.params);
    const { quantity } = parseBody(UpdateWishlistItemSchema, req.body);
    const item = await wishlistService.updateItemQuantity(clientId, itemId, quantity);
    return ResponseStore.ok(res, { item });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/wishlist/checkout
 */
export async function checkoutAll(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const result = await wishlistService.checkoutAll(clientId);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/wishlist/items/:itemId
 */
export async function removeProduct(req, res, next) {
  try {
    const { entity_id: clientId } = req.user;
    const { itemId } = parseParams(WishlistItemIdParamSchema, req.params);
    const result = await wishlistService.removeProduct(clientId, itemId);
    return ResponseStore.ok(res, result);
  } catch (err) {
    next(err);
  }
}
