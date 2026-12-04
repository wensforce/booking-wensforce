import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getClientProfile } from "../api/client.api";
import { isLoggedIn as selectIsLoggedIn } from "../app/store/slices/auth.slice";

/**
 * Shared across booking screens so a name entered or loaded once fills the next form.
 *
 * @type {{
 *   firstName: string,
 *   lastName: string,
 *   accountHasName: boolean,
 *   loaded: boolean,
 * }}
 */
const memory = {
  firstName: "",
  lastName: "",
  accountHasName: false,
  loaded: false,
};

/**
 * @param {unknown} value
 * @returns {string}
 */
function readName(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * First and last name for booking. Loads the client profile once, keeps later
 * edits in memory, and reports whether the account already had both names.
 *
 * @returns {{
 *   firstName: string,
 *   lastName: string,
 *   setFirstName: (value: string) => void,
 *   setLastName: (value: string) => void,
 *   namePayload: () => { first_name: string, last_name: string } | null,
 *   rememberSavedName: (firstName: string, lastName: string) => void,
 * }}
 */
export function useBookingClientName() {
  const loggedIn = useSelector(selectIsLoggedIn);
  const [firstName, setFirstNameState] = useState(memory.firstName);
  const [lastName, setLastNameState] = useState(memory.lastName);

  useEffect(() => {
    if (!loggedIn || memory.loaded) return undefined;

    let cancelled = false;

    void (async () => {
      try {
        const data = await getClientProfile();
        if (cancelled) return;
        const profileFirst = readName(data?.profile?.first_name);
        const profileLast = readName(data?.profile?.last_name);
        memory.accountHasName = Boolean(profileFirst && profileLast);
        memory.loaded = true;
        if (!memory.firstName && profileFirst) {
          memory.firstName = profileFirst;
          setFirstNameState(profileFirst);
        }
        if (!memory.lastName && profileLast) {
          memory.lastName = profileLast;
          setLastNameState(profileLast);
        }
      } catch {
        // Leave the fields empty so the booking form can collect them.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  const setFirstName = useCallback((value) => {
    memory.firstName = value;
    setFirstNameState(value);
  }, []);

  const setLastName = useCallback((value) => {
    memory.lastName = value;
    setLastNameState(value);
  }, []);

  const namePayload = useCallback(() => {
    const first_name = readName(firstName);
    const last_name = readName(lastName);
    if (!first_name || !last_name) return null;
    return { first_name, last_name };
  }, [firstName, lastName]);

  const rememberSavedName = useCallback((savedFirst, savedLast) => {
    const first_name = readName(savedFirst);
    const last_name = readName(savedLast);
    if (!first_name || !last_name) return;
    memory.firstName = first_name;
    memory.lastName = last_name;
    memory.accountHasName = true;
    memory.loaded = true;
    setFirstNameState(first_name);
    setLastNameState(last_name);
  }, []);

  return {
    firstName,
    lastName,
    setFirstName,
    setLastName,
    namePayload,
    rememberSavedName,
  };
}
