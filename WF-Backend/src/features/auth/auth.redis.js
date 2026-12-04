import { redis } from "../../config/redis.js";

/**
 * Fetches all country names, using Redis key `countries` as a cache.
 * On cache miss, calls the CountriesNow API and stores the JSON array.
 *
 * @returns {Promise<string[]>} Sorted list of country display names.
 */
export const getCountries = async() => {
    const countries = await redis.get("countries");
    if (!countries) {
        const response = await fetch(
            "https://countriesnow.space/api/v0.1/countries"
        );

        const result = await response.json();

        const countryNames = result.data.map((item) => item.country);
        await redis.set("countries", JSON.stringify(countryNames));
        return countryNames;
    }
    return JSON.parse(countries);
};

/**
 * Fetches state / province names for a country, cached under `states:{countryName}`.
 *
 * @param {string} countryName - Exact country name as returned by {@link getCountries}
 *   (e.g. `"India"`).
 * @returns {Promise<string[]>} List of state names for that country.
 */
export const getStates = async (countryName) => {
    const cacheKey = `states:${countryName}`;
  
    const states = await redis.get(cacheKey);
  
    if (states) {
      return JSON.parse(states);
    }
  
    const response = await fetch(
      `https://countriesnow.space/api/v0.1/countries/states/q?country=${encodeURIComponent(countryName)}`
    );
  
    if (!response.ok) {
      throw new Error(`Failed to fetch states: ${response.status}`);
    }
  
    const result = await response.json();
  
    if (result.error) {
      throw new Error(result.msg || "Failed to fetch states");
    }
  
    const stateNames = result.data.states.map((item) => item.name);
  
    await redis.set(cacheKey, JSON.stringify(stateNames));
  
    return stateNames;
  };

/**
 * Fetches city names for a country + state pair, cached under
 * `cities:{countryName}:{stateName}`.
 *
 * @param {string} countryName - Country name (e.g. `"India"`).
 * @param {string} stateName   - State name from {@link getStates} (e.g. `"Maharashtra"`).
 * @returns {Promise<string[]>} List of city names for that state.
 */
export const getCities = async (countryName, stateName) => {
    const cacheKey = `cities:${countryName}:${stateName}`;
  
    // 1. Check Redis first
    const cachedCities = await redis.get(cacheKey);
  
    if (cachedCities) {
      return JSON.parse(cachedCities);
    }
  
    // 2. Fetch cities from CountriesNow
    const response = await fetch(
      "https://countriesnow.space/api/v0.1/countries/state/cities",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          country: countryName,
          state: stateName,
        }),
      }
    );
  
    const result = await response.json();

    // 3. Unknown country/state pairs return 404 from CountriesNow — treat as empty list
    if (!response.ok || result.error) {
      if (response.status === 404 || result.error) {
        return [];
      }

      throw new Error(`Failed to fetch cities: ${response.status}`);
    }
  
    // 5. CountriesNow returns an array of city names
    const cityNames = result.data;
  
    // 6. Store in Redis for 24 hours
    await redis.set(
      cacheKey,
      JSON.stringify(cityNames),
      "EX",
      60 * 60 * 24
    );
  
    // 7. Return cities
    return cityNames;
  };