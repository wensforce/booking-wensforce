import { AppError, ErrorCodes } from "../../utils/AppError.js";

/**
 * National phone rules, keyed by E.164 country calling code.
 * The regex is tested against country_code + phone, e.g. "+919876543210".
 *
 * Each pattern checks all of the following:
 * 1. The whole string matches — no spaces, dashes, parentheses, or extra characters.
 * 2. It starts with "+" and that exact country calling code.
 * 3. The national number is digits only.
 * 4. A trunk prefix "0" is not included.
 * 5. The first national digit is in that country's allowed range.
 * 6. The national number length is the length used by that country.
 * 7. Country-code digits plus national digits stay within the E.164 maximum of 15.
 *
 * "+1" is the NANP shape: area code and exchange each start with 2-9.
 */

/** @type {Record<string, number[]>} National number lengths, without a leading 0. */
const NATIONAL_LENGTHS = {
  "+93": [9],
  "+355": [8, 9],
  "+213": [8, 9],
  "+376": [6, 8, 9],
  "+244": [9],
  "+54": [10],
  "+374": [8],
  "+61": [9],
  "+43": [7, 13],
  "+994": [9],
  "+973": [8],
  "+880": [10],
  "+375": [9],
  "+32": [8, 9],
  "+501": [7],
  "+229": [8],
  "+975": [7, 8],
  "+591": [8],
  "+387": [8],
  "+267": [7, 8],
  "+55": [10, 11],
  "+673": [7],
  "+359": [8, 9],
  "+226": [8],
  "+257": [8],
  "+238": [7],
  "+855": [8, 9],
  "+237": [9],
  "+236": [8],
  "+235": [8],
  "+56": [9],
  "+86": [11],
  "+57": [10],
  "+269": [7],
  "+242": [9],
  "+506": [8],
  "+385": [8, 9],
  "+53": [8],
  "+357": [8],
  "+420": [9],
  "+243": [9],
  "+45": [8],
  "+253": [8],
  "+593": [8, 9],
  "+20": [10],
  "+503": [8],
  "+240": [9],
  "+291": [7],
  "+372": [7, 8],
  "+268": [8],
  "+251": [9],
  "+679": [7],
  "+358": [6, 12],
  "+33": [9],
  "+241": [7, 8],
  "+220": [7],
  "+995": [9],
  "+49": [6, 13],
  "+233": [9],
  "+30": [10],
  "+502": [8],
  "+224": [9],
  "+245": [7, 9],
  "+592": [7],
  "+509": [8],
  "+504": [8],
  "+36": [8, 9],
  "+354": [7],
  "+91": [10],
  "+62": [8, 12],
  "+98": [10],
  "+964": [10],
  "+353": [7, 9],
  "+972": [8, 9],
  "+39": [6, 11],
  "+81": [9, 10],
  "+962": [8, 9],
  "+7": [10],
  "+254": [9],
  "+686": [5, 8],
  "+965": [8],
  "+996": [9],
  "+856": [8, 10],
  "+371": [8],
  "+961": [7, 8],
  "+266": [8],
  "+231": [7, 9],
  "+218": [9],
  "+423": [7, 9],
  "+370": [8],
  "+352": [6, 11],
  "+261": [9],
  "+265": [9],
  "+60": [9, 10],
  "+960": [7],
  "+223": [8],
  "+356": [8],
  "+692": [7],
  "+222": [8],
  "+230": [8],
  "+52": [10],
  "+691": [7],
  "+373": [8],
  "+377": [8, 9],
  "+976": [8],
  "+382": [8],
  "+212": [9],
  "+258": [9],
  "+95": [8, 10],
  "+264": [9],
  "+674": [7],
  "+977": [8, 10],
  "+31": [9],
  "+64": [8, 10],
  "+505": [8],
  "+227": [8],
  "+234": [10],
  "+850": [8, 10],
  "+389": [8],
  "+47": [8],
  "+968": [8],
  "+92": [10],
  "+680": [7],
  "+970": [8, 9],
  "+507": [7, 8],
  "+675": [7, 8],
  "+595": [9],
  "+51": [8, 9],
  "+63": [10],
  "+48": [9],
  "+351": [9],
  "+974": [8],
  "+40": [9],
  "+250": [9],
  "+685": [5, 7],
  "+378": [6, 10],
  "+239": [7],
  "+966": [9],
  "+221": [9],
  "+381": [8, 9],
  "+248": [7],
  "+232": [8],
  "+65": [8],
  "+421": [9],
  "+386": [8],
  "+677": [7],
  "+252": [7, 9],
  "+27": [9],
  "+82": [8, 11],
  "+211": [9],
  "+34": [9],
  "+94": [9],
  "+249": [9],
  "+597": [6, 7],
  "+46": [7, 13],
  "+41": [9],
  "+963": [8, 9],
  "+886": [9],
  "+992": [9],
  "+255": [9],
  "+66": [9],
  "+670": [7, 8],
  "+228": [8],
  "+676": [5, 7],
  "+216": [8],
  "+90": [10],
  "+993": [8],
  "+688": [5, 6],
  "+256": [9],
  "+380": [9],
  "+971": [8, 9],
  "+44": [10],
  "+598": [8],
  "+998": [9],
  "+678": [5, 7],
  "+58": [10],
  "+84": [9],
  "+967": [9],
  "+260": [9],
  "+263": [9],
};

/** First national digit classes that are tighter than "not zero". */
const LEADING_DIGITS = {
  "+91": "6-9",
  "+61": "23478",
  "+65": "3689",
  "+86": "1-9",
  "+234": "7-9",
  "+971": "2-9",
};

/** Full country_code + national number patterns that are not a simple length rule. */
const SPECIAL_PATTERNS = {
  "+1": /^\+1[2-9]\d{2}[2-9]\d{6}$/,
};

/**
 * @param {string} code
 * @param {number[]} lengths
 * @param {string} leading
 * @returns {RegExp}
 */
function nationalPattern(code, lengths, leading) {
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  const quantifier = min === max ? `{${min - 1}}` : `{${min - 1},${max - 1}}`;
  const pattern = new RegExp(`^\\+${code.slice(1)}[${leading}]\\d${quantifier}$`);
  const countryDigits = code.length - 1;

  if (countryDigits + max > 15) {
    throw new Error(`Phone rule for ${code} exceeds the E.164 limit of 15 digits`);
  }

  return pattern;
}

const INVALID_PHONE_MESSAGE = "Enter a valid phone number";

/** @type {Map<string, RegExp>} */
const PHONE_RULES = new Map();

for (const [code, lengths] of Object.entries(NATIONAL_LENGTHS)) {
  const leading = LEADING_DIGITS[code] ?? "1-9";
  PHONE_RULES.set(code, nationalPattern(code, lengths, leading));
}

PHONE_RULES.set("+1", SPECIAL_PATTERNS["+1"]);
PHONE_RULES.set("+91", nationalPattern("+91", [10], "6-9"));

/**
 * @param {string} countryCode
 * @param {string} phone
 * @returns {string|null} Error message, or null when the pair matches.
 */
export function nationalPhoneError(countryCode, phone) {
  if (typeof countryCode !== "string" || !/^\+\d{1,4}$/.test(countryCode)) {
    return INVALID_PHONE_MESSAGE;
  }

  if (typeof phone !== "string" || !/^\d+$/.test(phone)) {
    return INVALID_PHONE_MESSAGE;
  }

  const pattern = PHONE_RULES.get(countryCode);
  if (!pattern || !pattern.test(`${countryCode}${phone}`)) {
    return INVALID_PHONE_MESSAGE;
  }

  return null;
}

/**
 * @param {string} countryCode
 * @param {string} phone
 * @returns {void}
 */
export function assertNationalPhone(countryCode, phone) {
  const message = nationalPhoneError(countryCode, phone);
  if (!message) return;

  throw new AppError(400, ErrorCodes.VALIDATION_ERROR, message, {
    field: "phone",
  });
}
