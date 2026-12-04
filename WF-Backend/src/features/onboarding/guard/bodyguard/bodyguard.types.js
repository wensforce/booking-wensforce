/**
 * @typedef {'male'|'female'|'other'} Gender
 * @typedef {'yes'|'no'|'na'} Triceps
 * @typedef {'buzz_cut'|'fauji_crew_cut'|'ivy_league'|'flat_top'|'comb_over'|'tapper_fade'|'side_part'|'caesar_cut'|'bald'|'classic_groomed'} Hairstyle
 * @typedef {'french_beard'|'clean_shaved'|'clean_shaved_moustache'|'sikh_kesh'|'tapered_beard'|'ducktail_beard'|'classic_trimmed'} BeardStyle
 * @typedef {'1'|'2'|'3'} StomachShape   Frontend values — service maps to 's1'|'s2'|'s3'
 * @typedef {'yes'|'no'} YesNo
 * @typedef {'permanent'|'temporary'} JobType
 */

/**
 * @typedef {Object} Stage0Payload
 * @property {boolean} is_armed
 */

/**
 * @typedef {Object} Stage1Payload
 * @property {string}  first_name
 * @property {string}  last_name
 * @property {string}  [email]
 * @property {Gender}  gender
 * @property {string}  [date_of_birth]   ISO date string YYYY-MM-DD
 * @property {boolean} is_convicted
 * @property {string}  [referred_by]
 */

/**
 * @typedef {Object} Stage2Payload
 * @property {number}  height_feet
 * @property {number}  height_inches
 * @property {number}  weight_kg
 * @property {number}  chest_inches
 * @property {number}  biceps_inches
 * @property {Triceps} triceps
 */

/**
 * @typedef {Object} Stage3Payload
 * @property {Hairstyle}    hairstyle
 * @property {BeardStyle}   beard_style
 * @property {StomachShape} stomach
 * @property {StomachShape} shape
 */

/**
 * @typedef {Object} Stage4Payload
 * @property {number}   force_regiment_id
 * @property {number[]} weapon_ids         Empty array if unarmed
 * @property {YesNo}    civilian
 * @property {YesNo}    ncc
 * @property {YesNo}    nss
 */

/**
 * @typedef {Object} Stage5Payload
 * @property {boolean} has_previous_employer
 * @property {string}  [previous_employer]
 */

/**
 * @typedef {Object} Stage6Payload
 * @property {JobType} job_type
 * @property {string}  available_from  ISO date string
 */

/**
 * @typedef {Object} Stage7Payload
 * @property {number[]} skill_ids
 */

/**
 * @typedef {Object} Stage9Payload
 * @property {string}   address_line1
 * @property {string}   [address_line2]
 * @property {string}   address_city
 * @property {string}   address_state
 * @property {string}   [address_country]
 * @property {string}   address_pincode
 * @property {string}   [permanent_address_line1]
 * @property {string}   [permanent_address_line2]
 * @property {string}   [permanent_city]
 * @property {string}   [permanent_state]
 * @property {string}   [permanent_country]
 * @property {string}   [permanent_pincode]
 * @property {string}   [preferred_city]
 * @property {string}   [preferred_state]
 * @property {number}   [preferred_latitude]
 * @property {number}   [preferred_longitude]
 * @property {number[]} [language_ids]
 */

/**
 * @typedef {Object} PendingCertificate
 * @property {number} skill_id
 * @property {string} skill_name
 * @property {object} certificate_schema
 */

/**
 * @typedef {Object} StageResponse
 * @property {number|string} current_stage
 * @property {number|string} next_stage
 * @property {number}        bodyguard_id
 */
