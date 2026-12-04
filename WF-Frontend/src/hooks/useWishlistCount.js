import { useSelector } from "react-redux";
import { isLoggedIn as selectIsLoggedIn } from "../app/store/slices/auth.slice";
import { selectWishlistItems } from "../app/store/slices/wishlist.slice";

/**
 * Header badge count from Redux. The list is loaded on the first home landing,
 * again when the wishlist tab opens, and after each wishlist write.
 *
 * @returns {number}
 */
export function useWishlistCount() {
  const loggedIn = useSelector(selectIsLoggedIn);
  const count = useSelector(selectWishlistItems).length;
  return loggedIn ? count : 0;
}
