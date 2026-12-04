/** @typedef {{ label: string; value: string }} LocationOption */

/** @type {LocationOption[]} */
export const COUNTRIES = [{ label: "India", value: "IN" }];

/** @type {Record<string, LocationOption[]>} */
export const STATES_BY_COUNTRY = {
  IN: [
    { label: "Maharashtra", value: "MH" },
    { label: "Karnataka", value: "KA" },
    { label: "Delhi", value: "DL" },
    { label: "Gujarat", value: "GJ" },
  ],
};

/** @type {Record<string, LocationOption[]>} */
export const CITIES_BY_STATE = {
  MH: [
    { label: "Mumbai", value: "mumbai" },
    { label: "Pune", value: "pune" },
    { label: "Nagpur", value: "nagpur" },
  ],
  KA: [
    { label: "Bengaluru", value: "bengaluru" },
    { label: "Mysuru", value: "mysuru" },
  ],
  DL: [{ label: "New Delhi", value: "new-delhi" }],
  GJ: [
    { label: "Ahmedabad", value: "ahmedabad" },
    { label: "Surat", value: "surat" },
  ],
};
