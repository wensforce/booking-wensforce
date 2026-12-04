import { useEffect, useState } from "react";
import { getBookingAdvanceRate } from "../api/booking.api";
import { getApiErrorMessage } from "../lib/apiError";

/**
 * Advance percent from utility `booking_percentage`.
 *
 * @returns {{ percentage: number|null, error: string|null }}
 */
export function useBookingAdvanceRate() {
  const [percentage, setPercentage] = useState(/** @type {number|null} */ (null));
  const [error, setError] = useState(/** @type {string|null} */ (null));

  useEffect(() => {
    let cancelled = false;

    void getBookingAdvanceRate()
      .then((data) => {
        const value = Number(data?.booking_percentage);
        if (cancelled) return;
        if (!Number.isFinite(value) || value <= 0 || value > 100) {
          setError("Booking advance percentage is not configured.");
          return;
        }
        setPercentage(value);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Could not load the advance rate."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { percentage, error };
}
