/**
 * Server-side reverse geocoding for web clients.
 * Browsers cannot send a Nominatim User-Agent, so direct calls often return 403.
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
function normalizePincode(value) {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 6);
}

/**
 * @param {Record<string, unknown>} address
 * @returns {{ country: string; state: string; city: string; pincode: string }}
 */
export function parseNominatimAddress(address) {
  const cityCandidates = [
    address.city,
    address.town,
    address.village,
    address.municipality,
    address.suburb,
    address.city_district,
    address.county,
    address.state_district,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);

  return {
    country: String(address.country ?? "").trim(),
    state: String(address.state ?? address.region ?? "").trim(),
    city: cityCandidates[0] ?? "",
    pincode: normalizePincode(address.postcode),
  };
}

/**
 * @param {number} latitude
 * @param {number} longitude
 * @returns {Promise<{ country: string; state: string; city: string; pincode: string }>}
 */
export async function reverseGeocodeCoordinates(latitude, longitude) {
  const params = new URLSearchParams({
    format: "json",
    lat: String(latitude),
    lon: String(longitude),
    "accept-language": "en",
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "WensForceBackend/1.0 (location onboarding)",
      },
    },
  );

  if (!response.ok) {
    throw new Error("Could not look up your address from GPS coordinates.");
  }

  const data = await response.json();
  const address = parseNominatimAddress(
    /** @type {Record<string, unknown>} */ (data?.address ?? {}),
  );

  if (!address.country && !address.state && !address.city) {
    throw new Error("Location lookup did not return enough address details.");
  }

  return address;
}
