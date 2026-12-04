import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  addWishlistItem,
  checkoutEntireWishlist,
  getWishlist,
  removeWishlistItem,
} from "../../../api/wishlist.api";
import { getApiErrorMessage } from "../../../lib/apiError";
import { clearUser, clientIdFromUser, getUser, setUser } from "./auth.slice";

/**
 * @typedef {object} WishlistState
 * @property {string|null} wishlistId
 * @property {import("../../../api/wishlist.api").WishlistItem[]} items
 * @property {"idle"|"loading"|"succeeded"|"failed"} status  - wishlist read
 * @property {boolean} mutating  - a write (add / update / remove) is in flight
 * @property {string|null} busyItemId  - item currently being updated or removed
 * @property {string|null} error
 */

/**
 * Read: GET /wishlist and store the result.
 */
export const fetchWishlist = createAsyncThunk(
  "wishlist/fetch",
  async (_, { getState, rejectWithValue }) => {
    const scope = getState().wishlist.scope;
    const ownerId = clientIdFromUser(getUser(getState()));
    if (!ownerId) {
      return rejectWithValue({
        scope,
        message: "Sign in to view your wishlist.",
      });
    }

    try {
      const data = await getWishlist();
      return { ...data, ownerId, scope };
    } catch (error) {
      return rejectWithValue({
        scope,
        message: getApiErrorMessage(error, "Could not load your wishlist."),
      });
    }
  },
);

/**
 * Drop cached lines, run the backend write, then store a fresh read.
 * A failed write reloads the previous server list so the badge is not left empty.
 *
 * @template A
 * @param {string} type
 * @param {(arg: A) => Promise<unknown>} mutate
 * @param {string} fallbackMessage
 */
function createWishlistMutation(type, mutate, fallbackMessage) {
  return createAsyncThunk(type, async (arg, { dispatch, rejectWithValue }) => {
    dispatch(invalidateWishlist());
    try {
      await mutate(/** @type {A} */ (arg));
    } catch (error) {
      await dispatch(fetchWishlist());
      return rejectWithValue(getApiErrorMessage(error, fallbackMessage));
    }

    const result = await dispatch(fetchWishlist());
    if (fetchWishlist.rejected.match(result)) {
      const payload = result.payload;
      const message =
        payload && typeof payload === "object" && typeof payload.message === "string"
          ? payload.message
          : "Could not refresh your wishlist.";
      return rejectWithValue(message);
    }
    return null;
  });
}

/**
 * Same cache cycle as other wishlist writes. Returns the backend payload so
 * checkout can start payment from it.
 *
 * @template A
 * @template R
 * @param {string} type
 * @param {(arg: A) => Promise<R>} mutate
 * @param {string} fallbackMessage
 */
function createCheckoutThunk(type, mutate, fallbackMessage) {
  return createAsyncThunk(type, async (arg, { dispatch, rejectWithValue }) => {
    dispatch(invalidateWishlist());
    /** @type {R} */
    let value;
    try {
      value = await mutate(/** @type {A} */ (arg));
    } catch (error) {
      await dispatch(fetchWishlist());
      return rejectWithValue(getApiErrorMessage(error, fallbackMessage));
    }

    await dispatch(fetchWishlist());
    return value;
  });
}

export const addToWishlist = createWishlistMutation(
  "wishlist/addItem",
  (payload) => addWishlistItem(payload),
  "Could not add to wishlist.",
);

export const removeFromWishlist = createWishlistMutation(
  "wishlist/removeItem",
  ({ itemId }) => removeWishlistItem(itemId),
  "Could not remove item.",
);

/**
 * Creates one booking per line and one Cashfree session, then stores the
 * wishlist the backend returns.
 */
export const checkoutWishlistAll = createCheckoutThunk(
  "wishlist/checkoutAll",
  () => checkoutEntireWishlist(),
  "Could not check out your wishlist.",
);

/** @type {WishlistState} */
const initialState = {
  wishlistId: null,
  items: [],
  status: "idle",
  mutating: false,
  busyItemId: null,
  error: null,
  /** Client id these lines belong to. A different sign-in drops the list. */
  ownerClientId: null,
  /** Bumped when the owner changes so an in-flight read cannot land later. */
  scope: 0,
};

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    clearWishlist: () => initialState,
    /**
     * Drops cached lines before a write. Keeps the in-flight mutation flags so
     * the screen stays locked until the backend read lands.
     */
    invalidateWishlist: (state) => {
      state.wishlistId = null;
      state.items = [];
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        if (action.payload?.scope !== state.scope) return;
        if (action.payload?.ownerId !== state.ownerClientId) return;
        state.wishlistId = action.payload.wishlist_id ?? null;
        state.items = action.payload.items ?? [];
        state.status = "succeeded";
        state.error = null;
      })
      .addCase(fetchWishlist.rejected, (state, action) => {
        const payload = action.payload;
        const scope = payload && typeof payload === "object" ? payload.scope : undefined;
        if (scope !== state.scope) return;
        state.status = "failed";
        state.error =
          payload && typeof payload === "object" && typeof payload.message === "string"
            ? payload.message
            : action.error.message ?? "Could not load your wishlist.";
      })
      .addCase(setUser, (state, action) => {
        const nextId = clientIdFromUser(action.payload);
        if (state.ownerClientId === nextId) return;
        return {
          ...initialState,
          ownerClientId: nextId,
          scope: state.scope + 1,
        };
      })
      .addCase(clearUser, (state) => ({
        ...initialState,
        scope: state.scope + 1,
      }));

    for (const thunk of [
      addToWishlist,
      removeFromWishlist,
      checkoutWishlistAll,
    ]) {
      builder
        .addCase(thunk.pending, (state, action) => {
          state.mutating = true;
          state.busyItemId = action.meta.arg?.itemId ?? null;
        })
        .addCase(thunk.fulfilled, (state) => {
          state.mutating = false;
          state.busyItemId = null;
        })
        .addCase(thunk.rejected, (state) => {
          state.mutating = false;
          state.busyItemId = null;
        });
    }
  },
});

export const { clearWishlist, invalidateWishlist } = wishlistSlice.actions;

export default wishlistSlice.reducer;

/** @param {{ wishlist: WishlistState }} state */
export const selectWishlistItems = (state) => state.wishlist.items;
/** @param {{ wishlist: WishlistState }} state */
export const selectWishlistStatus = (state) => state.wishlist.status;
/** @param {{ wishlist: WishlistState }} state */
export const selectWishlistError = (state) => state.wishlist.error;
/** @param {{ wishlist: WishlistState }} state */
export const selectWishlistBusyItemId = (state) => state.wishlist.busyItemId;
/** @param {{ wishlist: WishlistState }} state */
export const selectWishlistMutating = (state) => state.wishlist.mutating;
