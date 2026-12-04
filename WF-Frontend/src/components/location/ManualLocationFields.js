import { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  getCities,
  getCountries,
  getStates,
} from "../../api/auth.api";
import { findBestLocationMatch } from "../../lib/locationMatch";
import Input from "../ui/input";
import Select from "../ui/Select";

/**
 * @param {string[]} names
 * @returns {{ label: string; value: string }[]}
 */
function toSelectOptions(names) {
  return names.map((name) => ({ label: name, value: name }));
}

/**
 * Country / state / city dropdowns backed by auth location APIs.
 * Optionally pre-selects values from GPS reverse-geocoding when options load.
 *
 * @param {object} props
 * @param {string} props.country
 * @param {string} props.state
 * @param {string} props.city
 * @param {(value: string) => void} props.onCountryChange
 * @param {(value: string) => void} props.onStateChange
 * @param {(value: string) => void} props.onCityChange
 * @param {string} props.pincode
 * @param {(value: string) => void} props.onPincodeChange
 * @param {{ country?: string; state?: string; city?: string; pincode?: string } | null} [props.detectedLocation]
 * @param {boolean} [props.isLocating]
 * @returns {import("react").ReactElement}
 */
export default function ManualLocationFields({
  country,
  state,
  city,
  onCountryChange,
  onStateChange,
  onCityChange,
  pincode,
  onPincodeChange,
  detectedLocation = null,
  isLocating = false,
}) {
  const [countryNames, setCountryNames] = useState([]);
  const [stateNames, setStateNames] = useState([]);
  const [cityNames, setCityNames] = useState([]);
  const [statesCountry, setStatesCountry] = useState("");
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  const appliedDetection = useRef({
    country: false,
    state: false,
    city: false,
    pincode: false,
  });
  const loadedCountryRef = useRef("");

  const statesReadyForCountry = Boolean(country) && statesCountry === country;
  const stateIsValid = statesReadyForCountry && stateNames.includes(state);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoadingCountries(true);
      try {
        const data = await getCountries();
        if (cancelled) return;

        setCountryNames(Array.isArray(data?.countries) ? data.countries : []);
      } finally {
        if (!cancelled) setLoadingCountries(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (
      !detectedLocation?.country ||
      appliedDetection.current.country ||
      country ||
      countryNames.length === 0
    ) {
      return;
    }

    const match = findBestLocationMatch(countryNames, detectedLocation.country);
    if (match) {
      appliedDetection.current.country = true;
      onCountryChange(match);
    }
  }, [country, countryNames, detectedLocation, onCountryChange]);

  useEffect(() => {
    if (
      !detectedLocation?.pincode ||
      appliedDetection.current.pincode ||
      pincode
    ) {
      return;
    }

    appliedDetection.current.pincode = true;
    onPincodeChange(detectedLocation.pincode);
  }, [detectedLocation, onPincodeChange, pincode]);

  useEffect(() => {
    if (!country) {
      loadedCountryRef.current = "";
      setStateNames([]);
      setStatesCountry("");
      return undefined;
    }

    if (loadedCountryRef.current === country) {
      return undefined;
    }

    loadedCountryRef.current = country;

    let cancelled = false;

    onStateChange("");
    onCityChange("");
    setStateNames([]);
    setStatesCountry("");
    setLoadingStates(true);

    (async () => {
      try {
        const data = await getStates(country);
        if (cancelled) return;

        const names = Array.isArray(data?.states) ? data.states : [];
        setStateNames(names);
        setStatesCountry(country);
      } finally {
        if (!cancelled) setLoadingStates(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [country, onCityChange, onStateChange]);

  useEffect(() => {
    if (
      !detectedLocation?.state ||
      appliedDetection.current.state ||
      state ||
      !statesReadyForCountry ||
      stateNames.length === 0
    ) {
      return;
    }

    const match = findBestLocationMatch(stateNames, detectedLocation.state);
    if (match) {
      appliedDetection.current.state = true;
      onStateChange(match);
    }
  }, [
    detectedLocation,
    onStateChange,
    state,
    stateNames,
    statesReadyForCountry,
  ]);

  useEffect(() => {
    if (
      !detectedLocation?.city ||
      appliedDetection.current.city ||
      city ||
      !stateIsValid ||
      cityNames.length === 0
    ) {
      return;
    }

    const match = findBestLocationMatch(cityNames, detectedLocation.city);
    if (match) {
      appliedDetection.current.city = true;
      onCityChange(match);
    }
  }, [
    city,
    cityNames,
    detectedLocation,
    onCityChange,
    stateIsValid,
  ]);

  useEffect(() => {
    if (!stateIsValid) {
      setCityNames([]);
      return undefined;
    }

    let cancelled = false;
    setCityNames([]);
    setLoadingCities(true);

    (async () => {
      try {
        const data = await getCities(country, state);
        if (cancelled) return;

        const names = Array.isArray(data?.cities) ? data.cities : [];
        setCityNames(names);

        if (detectedLocation?.city && !appliedDetection.current.city && !city) {
          const match = findBestLocationMatch(names, detectedLocation.city);
          if (match) {
            appliedDetection.current.city = true;
            onCityChange(match);
          }
        } else if (city && !names.includes(city)) {
          onCityChange("");
        }
      } finally {
        if (!cancelled) setLoadingCities(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [city, country, detectedLocation, onCityChange, state, stateIsValid]);

  const countryOptions = useMemo(
    () => toSelectOptions(countryNames),
    [countryNames],
  );
  const stateOptions = useMemo(() => toSelectOptions(stateNames), [stateNames]);
  const cityOptions = useMemo(() => toSelectOptions(cityNames), [cityNames]);

  return (
    <>
      <Select
        label="Country"
        value={country}
        onValueChange={(value) => {
          loadedCountryRef.current = "";
          appliedDetection.current.state = false;
          appliedDetection.current.city = false;
          onCountryChange(value);
          onStateChange("");
          onCityChange("");
        }}
        items={countryOptions}
        placeholder={loadingCountries ? "Loading countries..." : "Select country"}
        enabled={!loadingCountries}
        searchable
        searchPlaceholder="Search country..."
      />

      <Select
        label="State"
        value={state}
        onValueChange={(value) => {
          appliedDetection.current.city = false;
          onStateChange(value);
          onCityChange("");
        }}
        items={stateOptions}
        placeholder={loadingStates ? "Loading states..." : "Select state"}
        enabled={Boolean(country) && !loadingStates}
        searchable
        searchPlaceholder="Search state..."
      />

      <Select
        label="City"
        value={city}
        onValueChange={onCityChange}
        items={cityOptions}
        placeholder={loadingCities ? "Loading cities..." : "Select city"}
        enabled={stateIsValid && !loadingCities}
        searchable
        searchPlaceholder="Search city..."
      />

      <View className="gap-2">
        <Text className="text-sm font-medium text-foreground">Pincode</Text>
        <Input
          value={pincode}
          onChangeText={(text) => {
            appliedDetection.current.pincode = true;
            onPincodeChange(text.replace(/\D/g, "").slice(0, 6));
          }}
          placeholder={
            isLocating ? "Detecting pincode..." : "Enter 6-digit pincode"
          }
          keyboardType="number-pad"
          maxLength={6}
          editable={!isLocating}
        />
      </View>
    </>
  );
}
