import { useEffect, useState } from "react";

const PLACES_URL = "https://places.googleapis.com/v1/places:autocomplete";
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

/**
 * @typedef {object} PlaceSuggestion
 * @property {string} id
 * @property {string} label
 * @property {string} mainText
 * @property {string} secondaryText
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
function readText(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  if ("text" in value && typeof value.text === "string") return value.text.trim();
  return "";
}

/**
 * @param {unknown} suggestion
 * @returns {PlaceSuggestion | null}
 */
function toPlaceSuggestion(suggestion) {
  const prediction =
    suggestion && typeof suggestion === "object" && "placePrediction" in suggestion
      ? suggestion.placePrediction
      : null;
  if (!prediction || typeof prediction !== "object") return null;

  const label = readText("text" in prediction ? prediction.text : "");
  const placeId = "placeId" in prediction && typeof prediction.placeId === "string" ? prediction.placeId : "";
  if (!label || !placeId) return null;

  const format =
    "structuredFormat" in prediction && prediction.structuredFormat && typeof prediction.structuredFormat === "object"
      ? prediction.structuredFormat
      : null;
  const mainText = format ? readText("mainText" in format ? format.mainText : "") : "";
  const secondaryText = format ? readText("secondaryText" in format ? format.secondaryText : "") : "";

  return {
    id: placeId,
    label,
    mainText: mainText || label,
    secondaryText,
  };
}

/**
 * @param {string} input
 * @param {AbortSignal} signal
 * @param {boolean} citiesOnly
 * @returns {Promise<PlaceSuggestion[]>}
 */
async function searchPlaces(input, signal, citiesOnly) {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return [];

  const response = await fetch(PLACES_URL, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
    },
    body: JSON.stringify({
      input,
      ...(citiesOnly ? { includedPrimaryTypes: ["(cities)"] } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error("Could not load places.");
  }

  const data = await response.json();
  const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
  return suggestions.map(toPlaceSuggestion).filter((place) => place !== null);
}

/**
 * Debounced Google place suggestions for a search string.
 *
 * @param {string} query
 * @param {{ enabled?: boolean, citiesOnly?: boolean }} [options]
 * @returns {{ places: PlaceSuggestion[], isLoading: boolean }}
 */
export function usePlacesSearch(query, options = {}) {
  const enabled = options.enabled !== false;
  const citiesOnly = options.citiesOnly === true;
  const [places, setPlaces] = useState(/** @type {PlaceSuggestion[]} */ ([]));
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const input = query.trim();
    if (!enabled || input.length < MIN_QUERY_LENGTH) {
      setPlaces([]);
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoading(true);
      searchPlaces(input, controller.signal, citiesOnly)
        .then((nextPlaces) => {
          if (!controller.signal.aborted) setPlaces(nextPlaces);
        })
        .catch((error) => {
          if (controller.signal.aborted || error?.name === "AbortError") return;
          setPlaces([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsLoading(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [citiesOnly, enabled, query]);

  return { places, isLoading };
}
