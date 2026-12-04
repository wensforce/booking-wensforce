import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/auth.slice";
import wishlistReducer from "./slices/wishlist.slice";
import catalogReducer from "./slices/catalog.slice";
const store = configureStore({
    reducer: {
        catalog: catalogReducer,
        auth: authReducer,
        wishlist: wishlistReducer,
    },
});

export default store;
