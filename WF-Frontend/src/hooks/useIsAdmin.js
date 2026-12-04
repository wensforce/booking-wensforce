import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getClientProfile } from "../api/client.api";
import { getApiErrorMessage } from "../lib/apiError";
import {
  failRoleLookup,
  getUser,
  isAuthReady,
  isLoggedIn,
  selectIsAdmin,
  selectRoleResolved,
  setUser,
} from "../app/store/slices/auth.slice";

/**
 * Whether the signed-in client is an admin.
 * Reads `auth.isAdmin`. If the session has no role yet, loads the client
 * profile once and stores `role` on the auth slice.
 *
 * @returns {boolean}
 */
export function useIsAdmin() {
  const dispatch = useDispatch();
  const isAdmin = useSelector(selectIsAdmin);
  const loggedIn = useSelector(isLoggedIn);
  const sessionReady = useSelector(isAuthReady);
  const roleResolved = useSelector(selectRoleResolved);
  const user = useSelector(getUser);

  useEffect(() => {
    if (!sessionReady || !loggedIn || roleResolved) return;

    let cancelled = false;

    (async () => {
      try {
        const data = await getClientProfile();
        const profile = data?.profile;
        if (cancelled || !profile || typeof profile !== "object") return;

        const role = profile.role === "admin" ? "admin" : "client";
        dispatch(setUser({ ...(user ?? {}), ...profile, role }));
      } catch (error) {
        if (!cancelled) {
          dispatch(failRoleLookup(getApiErrorMessage(error)));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dispatch, loggedIn, roleResolved, sessionReady, user]);

  return isAdmin;
}
