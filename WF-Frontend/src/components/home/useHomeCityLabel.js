import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getClientProfile } from "../../api/client.api";
import {
  isAuthReady as selectIsAuthReady,
  isLoggedIn as selectIsLoggedIn,
} from "../../app/store/slices/auth.slice";

/**
 * Saved city for the home header. Guests never hit the profile/location API.
 *
 * @returns {string}
 */
export function useHomeCityLabel() {
  const loggedIn = useSelector(selectIsLoggedIn);
  const sessionReady = useSelector(selectIsAuthReady);
  const [cityLabel, setCityLabel] = useState("Your city");

  useEffect(() => {
    if (!sessionReady) return;

    if (!loggedIn) {
      setCityLabel("Your city");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const data = await getClientProfile();
        const city = data?.profile?.city?.trim();
        if (!cancelled && city) {
          setCityLabel(city);
        }
      } catch {
        /* keep fallback city label */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loggedIn, sessionReady]);

  return cityLabel;
}
