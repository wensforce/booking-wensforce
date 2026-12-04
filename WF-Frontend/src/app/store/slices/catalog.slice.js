import { createAsyncThunk, createSelector, createSlice } from "@reduxjs/toolkit";
import { getApiErrorMessage } from "../../../lib/apiError";

/**
 * @typedef {object} CatalogRow
 * @property {string} id
 * @property {"product"|"category"|"sub_category"} [type]
 * @property {string|null} [parent_id]
 * @property {string} [slug]
 * @property {string} [name]
 * @property {boolean} [is_active]
 * @property {boolean} [is_asset]
 * @property {number} [sort_order]
 */

/**
 * @typedef {object} CatalogState
 * @property {Record<string, CatalogRow>} byId
 * @property {string[]} productIds
 * @property {Record<string, string[]>} childIdsByParentId
 * @property {"idle"|"loading"|"succeeded"|"failed"} status
 * @property {string|null} error
 */

/**
 * @param {CatalogRow[]} rows
 * @returns {Pick<CatalogState, "byId"|"productIds"|"childIdsByParentId">}
 */
function normalizeCatalog(rows) {
    /** @type {Record<string, CatalogRow>} */
    const byId = {};
    /** @type {string[]} */
    const productIds = [];
    /** @type {Record<string, string[]>} */
    const childIdsByParentId = {};

    for (const row of rows) {
        if (!row?.id) continue;

        byId[row.id] = row;

        if (row.type === "product") {
            productIds.push(row.id);
        }

        if (row.parent_id) {
            const siblings = childIdsByParentId[row.parent_id] ?? [];
            siblings.push(row.id);
            childIdsByParentId[row.parent_id] = siblings;
        }
    }

    return { byId, productIds, childIdsByParentId };
}

export const fetchCatalog = createAsyncThunk(
    "catalog/fetch",
    async (_, { rejectWithValue }) => {
        try {
            const { getCatalog } = await import("../../../api/product.api");
            const data = await getCatalog();
            return Array.isArray(data) ? data : [];
        } catch (error) {
            return rejectWithValue(getApiErrorMessage(error, "Could not load catalog."));
        }
    },
    {
        condition: (_, { getState }) => {
            const status = /** @type {{ catalog: CatalogState }} */ (getState()).catalog.status;
            return status === "idle";
        },
    },
);

/** @type {CatalogState} */
const initialState = {
    byId: {},
    productIds: [],
    childIdsByParentId: {},
    status: "idle",
    error: null,
};

const catalogSlice = createSlice({
    name: "catalog",
    initialState,
    reducers: {
        /** Drops the loaded tree so the next fetchCatalog request is allowed. */
        resetCatalog() {
            return initialState;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchCatalog.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(fetchCatalog.fulfilled, (state, action) => {
                const normalized = normalizeCatalog(action.payload);
                state.byId = normalized.byId;
                state.productIds = normalized.productIds;
                state.childIdsByParentId = normalized.childIdsByParentId;
                state.status = "succeeded";
                state.error = null;
            })
            .addCase(fetchCatalog.rejected, (state, action) => {
                state.status = "failed";
                state.error =
                    typeof action.payload === "string" && action.payload.trim()
                        ? action.payload
                        : (action.error.message ?? "Could not load catalog.");
            });
    },
});

export const { resetCatalog } = catalogSlice.actions;

export default catalogSlice.reducer;

/**
 * @param {{ catalog: CatalogState }} state
 */
const selectCatalogState = (state) => state?.catalog ?? initialState;

/**
 * @param {{ catalog: CatalogState }} state
 */
export const selectCatalogStatus = (state) => selectCatalogState(state).status;

/**
 * @param {{ catalog: CatalogState }} state
 */
export const selectCatalogError = (state) => selectCatalogState(state).error;

const EMPTY_ROWS = [];

export const selectProducts = createSelector(
    [selectCatalogState],
    (catalog) => {
        if (catalog.productIds.length === 0) return EMPTY_ROWS;
        return catalog.productIds.map((id) => catalog.byId[id]).filter(Boolean);
    },
);

/** One memoized selector per parent so callers with different ids do not bust each other. */
const childrenSelectorByParentId = new Map();

/**
 * @param {{ catalog: CatalogState }} state
 * @param {string | null | undefined} parentId
 */
export function selectChildren(state, parentId) {
    if (!parentId) return EMPTY_ROWS;

    let selector = childrenSelectorByParentId.get(parentId);
    if (!selector) {
        selector = createSelector(
            [
                (rootState) => selectCatalogState(rootState).byId,
                (rootState) =>
                    selectCatalogState(rootState).childIdsByParentId[parentId],
            ],
            (byId, ids) => {
                if (!ids || ids.length === 0) return EMPTY_ROWS;
                return ids.map((id) => byId[id]).filter(Boolean);
            },
        );
        childrenSelectorByParentId.set(parentId, selector);
    }

    return selector(state);
}
