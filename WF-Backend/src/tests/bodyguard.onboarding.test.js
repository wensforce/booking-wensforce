/**
 * @file tests/bodyguard.onboarding.test.js
 * @description Bodyguard onboarding API test suite.
 *
 * Covers:
 *   POST /api/v1/bodyguards/onboarding/stage/0  through  /stage/9
 *   POST /api/v1/bodyguards/onboarding/stage/7/certificate/:skill_id
 *   POST /api/v1/bodyguards/onboarding/stage/8/photo
 *   GET  /api/v1/bodyguards/profile
 *
 * Mocking strategy:
 *   - Prisma    → globalThis.__prismaMock (set up in jest.setup.js)
 *   - S3        → jest.mock (uploadToS3 returns a fake key; getSignedUrl returns a fake URL)
 *   - Cashfree  → jest.mock (verifyDrivingLicense returns VALID)
 *   - MSG91     → jest.mock (OTP always accepted via VALID_OTP='123456')
 *
 * All store state is reset before every test via seedBaseFixtures().
 */

import request from 'supertest';
import app     from '../app.js';
import { redis } from '../config/redis.js';
import {
  INDIA,
  SKILL,
  EXTRA_DETAILS,
  WEAPON,
  REGIMENT,
  FAKE_JPEG,
  FAKE_PDF,
  FAKE_PNG,
  FAKE_5MB_PLUS,
  seedBaseFixtures,
} from './__fixtures__/index.js';
import {
  loginUser,
  authGet,
  authPost,
  multipartPost,
} from './__helpers__/index.js';

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('../utils/s3.service.js', () => ({
  uploadToS3:    jest.fn().mockResolvedValue('mocked/s3/key.webp'),
  getSignedUrl:  jest.fn().mockResolvedValue('https://s3.example.com/mocked-signed-url'),
  getSignedUrls: jest.fn().mockResolvedValue({}),
  deleteFromS3:  jest.fn().mockResolvedValue(undefined),
  s3Keys: {
    bodyguardProfile: jest.fn((id)             => `bodyguards/${id}/profile_ts`),
    bodyguardPhoto:   jest.fn((id)             => `bodyguards/${id}/photos/ts`),
    bodyguardCert:    jest.fn((id, slug)        => `bodyguards/${id}/certificates/${slug}_ts`),
    sgProfile:        jest.fn((id)             => `security-guards/${id}/profile_ts`),
    sgCert:           jest.fn((id, slug)        => `security-guards/${id}/certificates/${slug}_ts`),
    vendorProfile:    jest.fn((id)             => `vendors/${id}/profile_ts`),
    kycPan:           jest.fn((type, id)        => `kyc/${type}/${id}/pan_ts`),
    kycAadhaarFront:  jest.fn((type, id)        => `kyc/${type}/${id}/aadhaar_front_ts`),
    kycAadhaarBack:   jest.fn((type, id)        => `kyc/${type}/${id}/aadhaar_back_ts`),
  },
}));

jest.mock('../utils/cashfree.service.js', () => ({
  verifyDrivingLicense: jest.fn().mockResolvedValue({
    status: 'VALID',
    name:   'Rajesh Kumar',
    dob:    '1995-06-15',
  }),
  verifyBankAccount: jest.fn().mockResolvedValue({ account_status: 'VALID', name_at_bank: 'RAJESH KUMAR' }),
  verifyPan:         jest.fn().mockResolvedValue({ status: 'VALID', name: 'Rajesh Kumar' }),
  verifyAadhaar:     jest.fn().mockResolvedValue({
    status: 'VALID', name: 'Rajesh Kumar',
    address: { state: 'Maharashtra', pincode: '411001' },
  }),
}));

// ─── Store reference & lifecycle ──────────────────────────────────────────────

const store    = globalThis.__prismaMock.__store;
const BASE     = '/bodyguards/onboarding';

beforeEach(async () => {
  seedBaseFixtures(store);
  // Clear any lingering OTP keys
  const keys = await redis.keys('otp:*');
  if (keys.length) await redis.del(keys);
});

afterAll(async () => {
  await redis.quit();
});

// ─── Login helper ─────────────────────────────────────────────────────────────

/**
 * Log in the bodyguard fixture for the given stage key.
 *
 * Key → phone → current_stage mapping:
 *   0  → 9001000001 → stage 0 (can submit stage 0 + 1)
 *   1  → 9002000001 → stage 1 (can submit stage 1 + 2)
 *   2  → 9003000001 → stage 2
 *   3  → 9004000001 → stage 3
 *   4a → 9005000001 → stage 4 armed
 *   4b → 9006000001 → stage 4 unarmed
 *   5  → 9007000001 → stage 5
 *   6  → 9008000001 → stage 6
 *   7a → 9009000001 → stage 8 (non-cert skills, advanced)
 *   7b → 9010000001 → stage 7 (cert-required skills, pending)
 *   8  → 9011000001 → stage 8
 *   9  → 9012000001 → stage 10 (onboarding complete)
 *   approved → 9013000001 → full KYC approved
 *
 * @param {number|string} stageKey
 * @returns {Promise<{ access_token: string }>}
 */
async function loginBG(stageKey) {
  const phones = {
    0:        '9001000001',
    1:        '9002000001',
    2:        '9003000001',
    3:        '9004000001',
    '4a':     '9005000001',
    '4b':     '9006000001',
    5:        '9007000001',
    6:        '9008000001',
    '7a':     '9009000001',
    '7b':     '9010000001',
    8:        '9011000001',
    9:        '9012000001',
    approved: '9013000001',
  };
  return loginUser(INDIA.country_code, phones[stageKey], 'bodyguard');
}

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 0 — Type & armed/unarmed selection
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/0', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginUser(INDIA.country_code, '9099000001', 'bodyguard'));
  });

  describe('Success', () => {
    test('is_armed = true → 200, next_stage 1', async () => {
      const res = await authPost(`${BASE}/stage/0`, token, { is_armed: true });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.next_stage).toBe(1);
    });

    test('is_armed = false → 200, next_stage 1', async () => {
      const res = await authPost(`${BASE}/stage/0`, token, { is_armed: false });
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(1);
    });
  });

  describe('Validation', () => {
    test('missing is_armed → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/0`, token, {});
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('is_armed');
    });

    test('is_armed as string "yes" → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/0`, token, { is_armed: 'yes' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Auth', () => {
    test('missing Authorization → 401', async () => {
      const res = await request(app).post('/api/v1/bodyguards/onboarding/stage/0').send({ is_armed: false });
      expect(res.status).toBe(401);
    });

    test('security_guard JWT hitting bodyguard route → 403 FORBIDDEN', async () => {
      const { access_token: sgToken } = await loginUser(INDIA.country_code, '9021000001', 'security_guard');
      const res = await authPost(`${BASE}/stage/0`, sgToken, { is_armed: false });
      expect(res.status).toBe(403);
      expect(res.body.error_code).toBe('FORBIDDEN');
    });
  });

  describe('Business rules', () => {
    test('blocked bodyguard → 423 ACCOUNT_BLOCKED', async () => {
      const { access_token: blockedToken } = await loginUser(INDIA.country_code, '9000000001', 'bodyguard');
      const res = await authPost(`${BASE}/stage/0`, blockedToken, { is_armed: false });
      expect(res.status).toBe(423);
      expect(res.body.error_code).toBe('ACCOUNT_BLOCKED');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 1 — Personal Details
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/1', () => {
  const VALID = {
    first_name:   'Rajesh',
    last_name:    'Kumar',
    email:        'raj@email.com',
    gender:       'male',
    is_convicted: false,
    referred_by:  'REF-007',
  };

  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(0));
  });

  describe('Success', () => {
    test('valid payload → 200, next_stage 2', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, VALID);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.next_stage).toBe(2);
    });

    test('email omitted → 200 (email is optional)', async () => {
      const { email, ...noEmail } = VALID;
      const res = await authPost(`${BASE}/stage/1`, token, noEmail);
      expect(res.status).toBe(200);
    });

    test('referred_by omitted → 200 (referred_by is optional)', async () => {
      const { referred_by, ...noRef } = VALID;
      const res = await authPost(`${BASE}/stage/1`, token, noRef);
      expect(res.status).toBe(200);
    });

    test('is_convicted = true → 200 (does NOT block submission)', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, { ...VALID, is_convicted: true });
      expect(res.status).toBe(200);
    });

    test('re-submission at stage 1 → 200 (updates without regressing current_stage)', async () => {
      const { access_token: t2 } = await loginBG(1);
      const res = await authPost(`${BASE}/stage/1`, t2, { ...VALID, first_name: 'Ramesh' });
      expect(res.status).toBe(200);
      // current_stage must not go back to 0
      expect(res.body.current_stage).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Validation', () => {
    test.each(['first_name', 'last_name', 'gender'])('missing %s → 400', async (field) => {
      const body = { ...VALID };
      delete body[field];
      const res = await authPost(`${BASE}/stage/1`, token, body);
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe(field);
    });

    test('invalid gender enum → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, { ...VALID, gender: 'unknown' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('invalid email format → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, { ...VALID, email: 'not-an-email' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Stage gating', () => {
    test('call stage/2 before stage/1 done → 422 STAGE_INCOMPLETE', async () => {
      const res = await authPost(`${BASE}/stage/2`, token, {
        height_feet: 5, height_inches: 11, weight_kg: 82.5,
        chest_inches: 40.0, biceps_inches: 14.5, triceps: 'yes',
      });
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 2 — Physical Measurements I
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/2', () => {
  const VALID = {
    height_feet:   5,
    height_inches: 11,
    weight_kg:     82.5,
    chest_inches:  40.0,
    biceps_inches: 14.5,
    triceps:       'yes',
  };

  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(1));
  });

  describe('Success', () => {
    test('valid payload → 200, next_stage 3', async () => {
      const res = await authPost(`${BASE}/stage/2`, token, VALID);
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(3);
    });
  });

  describe('Validation', () => {
    test.each(['height_feet', 'height_inches', 'weight_kg', 'chest_inches', 'biceps_inches', 'triceps'])(
      'missing %s → 400', async (field) => {
        const body = { ...VALID };
        delete body[field];
        const res = await authPost(`${BASE}/stage/2`, token, body);
        expect(res.status).toBe(400);
        expect(res.body.error_code).toBe('VALIDATION_ERROR');
      },
    );

    test('invalid triceps enum → 400', async () => {
      const res = await authPost(`${BASE}/stage/2`, token, { ...VALID, triceps: 'maybe' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('negative weight_kg → 400', async () => {
      const res = await authPost(`${BASE}/stage/2`, token, { ...VALID, weight_kg: -5 });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Stage gating', () => {
    test('call stage/2 with stage-1 bodyguard → allowed (re-submission)', async () => {
      // A stage-1 bodyguard can attempt stage 2 only after completing stage 1
      // Our stageGuard: current_stage(1) >= 2-1(1) → passes
      const res = await authPost(`${BASE}/stage/2`, token, VALID);
      expect(res.status).toBe(200);
    });

    test('call stage/3 before stage/2 → 422 STAGE_INCOMPLETE', async () => {
      const res = await authPost(`${BASE}/stage/3`, token, {
        hairstyle: 'buzz_cut', beard_style: 'french_beard', stomach: '1', shape: '2',
      });
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 3 — Physical Measurements II
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/3', () => {
  const VALID = { hairstyle: 'buzz_cut', beard_style: 'french_beard', stomach: '1', shape: '2' };

  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(2));
  });

  describe('Success', () => {
    test.each(['buzz_cut', 'fauji_crew_cut', 'ivy_league', 'flat_top', 'comb_over',
               'tapper_fade', 'side_part', 'caesar_cut', 'bald', 'classic_groomed'])(
      'hairstyle "%s" → 200', async (hairstyle) => {
        const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, hairstyle });
        expect(res.status).toBe(200);
      },
    );

    test.each(['french_beard', 'clean_shaved', 'sikh_kesh', 'tapered_beard', 'classic_trimmed'])(
      'beard_style "%s" → 200', async (beard_style) => {
        const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, beard_style });
        expect(res.status).toBe(200);
      },
    );

    test('valid stomach values 1, 2, 3 all accepted', async () => {
      for (const val of ['1', '2', '3']) {
        const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, stomach: val, shape: val });
        expect(res.status).toBe(200);
      }
    });
  });

  describe('Validation', () => {
    test('invalid hairstyle → 400', async () => {
      const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, hairstyle: 'mohawk' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('invalid beard_style → 400', async () => {
      const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, beard_style: 'viking' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('invalid stomach value (5) → 400', async () => {
      const res = await authPost(`${BASE}/stage/3`, token, { ...VALID, stomach: '5' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Stage gating', () => {
    test('call stage/4 before stage/3 done → 422 STAGE_INCOMPLETE', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        force_regiment_id: REGIMENT.BSF, weapon_ids: [], civilian: 'no', ncc: 'no', nss: 'no',
      });
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 4 — Force Regiment, Weapons, Civic
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/4', () => {
  describe('Armed path (9005000001)', () => {
    /** @type {string} */
    let token;

    beforeEach(async () => {
      ({ access_token: token } = await loginBG('4a'));
    });

    test('valid armed payload with weapons → 200, next_stage 5', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        force_regiment_id: REGIMENT.BSF,
        weapon_ids: [WEAPON.REVOLVER, WEAPON.PISTOL],
        civilian: 'no', ncc: 'yes', nss: 'no',
      });
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(5);
    });

    test('armed with empty weapon_ids → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        force_regiment_id: REGIMENT.BSF,
        weapon_ids: [],
        civilian: 'no', ncc: 'no', nss: 'no',
      });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('armed with missing force_regiment_id → 400', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        weapon_ids: [WEAPON.PISTOL],
        civilian: 'no', ncc: 'no', nss: 'no',
      });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('weapon_ids with non-existent ID → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        force_regiment_id: REGIMENT.BSF,
        weapon_ids: [9999],
        civilian: 'no', ncc: 'no', nss: 'no',
      });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test.each(['civilian', 'ncc', 'nss'])('missing %s → 400', async (field) => {
      const body = { force_regiment_id: REGIMENT.BSF, weapon_ids: [WEAPON.PISTOL], civilian: 'yes', ncc: 'no', nss: 'no' };
      delete body[field];
      const res = await authPost(`${BASE}/stage/4`, token, body);
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Unarmed path (9006000001)', () => {
    /** @type {string} */
    let token;

    beforeEach(async () => {
      ({ access_token: token } = await loginBG('4b'));
    });

    test('unarmed, no weapon_ids, no force_regiment_id → 200', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {
        civilian: 'yes', ncc: 'no', nss: 'no',
      });
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(5);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 5 — Previous Employer
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/5', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG('4a'));
  });

  test('has_previous_employer = false → 200', async () => {
    const res = await authPost(`${BASE}/stage/5`, token, { has_previous_employer: false });
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(6);
  });

  test('has_previous_employer = true with name → 200', async () => {
    const res = await authPost(`${BASE}/stage/5`, token, {
      has_previous_employer: true, previous_employer: 'XYZ Security',
    });
    expect(res.status).toBe(200);
  });

  test('has_previous_employer = true without name → 400', async () => {
    const res = await authPost(`${BASE}/stage/5`, token, { has_previous_employer: true });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
    expect(res.body.details.field).toBe('previous_employer');
  });

  test('missing has_previous_employer → 400', async () => {
    const res = await authPost(`${BASE}/stage/5`, token, {});
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 6 — Job Preferences
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/6', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(5));
  });

  test.each(['permanent', 'temporary'])('job_type "%s" → 200', async (job_type) => {
    const res = await authPost(`${BASE}/stage/6`, token, { job_type, available_from: '2025-08-01' });
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(7);
  });

  test('invalid job_type → 400', async () => {
    const res = await authPost(`${BASE}/stage/6`, token, { job_type: 'freelance', available_from: '2025-08-01' });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });

  test('invalid date format → 400', async () => {
    const res = await authPost(`${BASE}/stage/6`, token, { job_type: 'permanent', available_from: '01-08-2025' });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });

  test('missing job_type → 400', async () => {
    const res = await authPost(`${BASE}/stage/6`, token, { available_from: '2025-08-01' });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 7 — Skill Selection
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/7 — Skills', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(6));
  });

  describe('Success', () => {
    test('cert-required + non-cert mix → pending_certificates only for cert-required', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, {
        skill_ids: [SKILL.DRIVING_SKILLS, SKILL.FIRST_AID, SKILL.BATON_HANDLING],
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.pending_certificates)).toBe(true);

      const pendingIds = res.body.pending_certificates.map((p) => p.skill_id);
      expect(pendingIds).toContain(SKILL.DRIVING_SKILLS);
      expect(pendingIds).toContain(SKILL.FIRST_AID);
      expect(pendingIds).not.toContain(SKILL.BATON_HANDLING);
    });

    test('each pending_certificate includes certificate_schema with fields', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, { skill_ids: [SKILL.DRIVING_SKILLS] });
      expect(res.status).toBe(200);
      const dl = res.body.pending_certificates.find((p) => p.skill_id === SKILL.DRIVING_SKILLS);
      expect(dl).toBeDefined();
      expect(Array.isArray(dl.certificate_schema.fields)).toBe(true);
      const keys = dl.certificate_schema.fields.map((f) => f.key);
      expect(keys).toContain('license_number');
      expect(keys).toContain('expiry');
    });

    test('non-cert skills only → pending_certificates empty, stage advances to 8', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, {
        skill_ids: [SKILL.BATON_HANDLING, SKILL.LATHI_HANDLING],
      });
      expect(res.status).toBe(200);
      expect(res.body.pending_certificates).toHaveLength(0);
      expect(res.body.current_stage).toBe(8);
    });

    test('empty skill_ids → stage advances to 8 (no skills is valid)', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, { skill_ids: [] });
      expect(res.status).toBe(200);
      expect(res.body.pending_certificates).toHaveLength(0);
    });
  });

  describe('Validation', () => {
    test('skill_ids field missing → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, {});
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('skill_ids is not an array → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, { skill_ids: 2 });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('non-existent skill_id → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, { skill_ids: [9999] });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('inactive skill_id → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/7`, token, { skill_ids: [SKILL.GUN_HANDLING] });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 7b — Certificate Upload
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/7/certificate/:skill_id', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG('7b'));
  });

  const dlPath   = `${BASE}/stage/7/certificate/${SKILL.DRIVING_SKILLS}`;
  const martPath = `${BASE}/stage/7/certificate/${SKILL.CERTIFIED_MARTIAL_ART}`;
  const batonPath = `${BASE}/stage/7/certificate/${SKILL.BATON_HANDLING}`;

  describe('Success', () => {
    test('valid DL + PDF → 200, certificate_verified pending', async () => {
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.skill_id).toBe(SKILL.DRIVING_SKILLS);
      expect(typeof res.body.certificate_url).toBe('string');
      expect(res.body.certificate_verified).toBe('pending');
      expect(res.body.extra_details.license_number).toBe('MH0120150012345');
      expect(res.body.extra_details.expiry).toBe('2031-06-15');
    });

    test('JPEG file accepted', async () => {
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_JPEG, filename: 'dl.jpg', contentType: 'image/jpeg' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(200);
    });

    test('PNG file accepted', async () => {
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PNG, filename: 'dl.png', contentType: 'image/png' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(200);
    });

    test('vehicle_class optional — upload without it succeeds', async () => {
      const minimal = { license_number: 'MH0120150012345', expiry: '2031-06-15' };
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(minimal) },
      );
      expect(res.status).toBe(200);
    });

    test('last pending cert → stage advances to 8 (current_stage = 8)', async () => {
      // Upload first cert (DL)
      await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      // Upload second cert (Martial Art) — this is the last pending cert
      const res = await multipartPost(martPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'ma.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.CERTIFIED_MARTIAL_ART]) },
      );
      expect(res.status).toBe(200);
      expect(res.body.current_stage).toBe(8);
    });

    test('still pending certs remaining → current_stage stays 7', async () => {
      // Upload only one of two pending certs
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(200);
      expect(res.body.current_stage).toBe(7);
    });
  });

  describe('extra_details validation', () => {
    test('missing required license_number → 400 INVALID_EXTRA_DETAILS', async () => {
      const invalid = { expiry: '2031-06-15' };
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(invalid) },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('INVALID_EXTRA_DETAILS');
    });

    test('missing required expiry → 400 INVALID_EXTRA_DETAILS', async () => {
      const invalid = { license_number: 'MH0120150012345' };
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(invalid) },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('INVALID_EXTRA_DETAILS');
    });

    test('invalid date format for expiry → 400 INVALID_EXTRA_DETAILS', async () => {
      const invalid = { license_number: 'MH0120150012345', expiry: '15-06-2031' };
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(invalid) },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('INVALID_EXTRA_DETAILS');
    });

    test('invalid multiselect option for vehicle_class → 400 INVALID_EXTRA_DETAILS', async () => {
      const invalid = { license_number: 'MH0120150012345', expiry: '2031-06-15', vehicle_class: ['SPACESHIP'] };
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(invalid) },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('INVALID_EXTRA_DETAILS');
    });

    test('non-JSON extra_details → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { extra_details: 'not-valid-json' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Business rules', () => {
    test('skill not previously selected → 404 NOT_FOUND', async () => {
      // SKILL.GUN_HANDLING not in bodyguard 7b skill list
      const res = await multipartPost(`${BASE}/stage/7/certificate/${SKILL.GUN_HANDLING}`, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'cert.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.GUN_HANDLING]) },
      );
      expect(res.status).toBe(404);
      expect(res.body.error_code).toBe('NOT_FOUND');
    });

    test('skill does not require certificate → 400', async () => {
      const res = await multipartPost(batonPath, token,
        [{ field: 'certificate_file', buffer: FAKE_PDF, filename: 'baton.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify({}) },
      );
      expect(res.status).toBe(400);
    });

    test('missing file → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(dlPath, token, [],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('file over 10 MB → 413', async () => {
      const res = await multipartPost(dlPath, token,
        [{ field: 'certificate_file', buffer: FAKE_5MB_PLUS, filename: 'big.pdf', contentType: 'application/pdf' }],
        { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
      );
      expect(res.status).toBe(413);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 8 — Gallery Photos
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/8/photo', () => {
  /** @type {string} */
  let token;
  const PHOTO = `${BASE}/stage/8/photo`;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG('7a'));
  });

  describe('Success', () => {
    test('primary JPEG upload → 201, is_primary true', async () => {
      const res = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_JPEG, filename: 'photo.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'true' },
      );
      expect(res.status).toBe(201);
      expect(res.body.is_primary).toBe(true);
      expect(typeof res.body.photo_id).toBe('number');
      expect(typeof res.body.photo_url).toBe('string');
    });

    test('PNG photo → 201', async () => {
      const res = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_PNG, filename: 'photo.png', contentType: 'image/png' }],
        { is_primary: 'false' },
      );
      expect(res.status).toBe(201);
    });

    test('non-primary upload → 201, is_primary false', async () => {
      const res = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_JPEG, filename: 'p2.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'false' },
      );
      expect(res.status).toBe(201);
      expect(res.body.is_primary).toBe(false);
    });

    test('setting new photo as primary unsets the old primary', async () => {
      // Upload first as primary
      const first = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_JPEG, filename: 'p1.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'true' },
      );
      expect(first.body.is_primary).toBe(true);
      const firstId = first.body.photo_id;

      // Upload second as primary — should unset first
      await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_JPEG, filename: 'p2.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'true' },
      );

      // The first photo should no longer be primary in the store
      const firstRecord = store.bodyguardPhoto?.find((p) => p.id === firstId);
      if (firstRecord) {
        expect(firstRecord.is_primary).toBe(false);
      }
    });
  });

  describe('Validation', () => {
    test('missing photo file → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(PHOTO, token, [], { is_primary: 'true' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('PDF sent as photo (wrong type) → 400 INVALID_FILE_TYPE', async () => {
      const res = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_PDF, filename: 'photo.pdf', contentType: 'application/pdf' }],
        { is_primary: 'false' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('INVALID_FILE_TYPE');
    });

    test('file over 10 MB → 413', async () => {
      const res = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_5MB_PLUS, filename: 'big.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'false' },
      );
      expect(res.status).toBe(413);
    });

    test('11th photo → 400 (10-photo cap)', async () => {
      for (let i = 0; i < 10; i++) {
        await multipartPost(PHOTO, token,
          [{ field: 'photo', buffer: FAKE_JPEG, filename: `p${i}.jpg`, contentType: 'image/jpeg' }],
          { is_primary: i === 0 ? 'true' : 'false' },
        );
      }
      const eleventh = await multipartPost(PHOTO, token,
        [{ field: 'photo', buffer: FAKE_JPEG, filename: 'p11.jpg', contentType: 'image/jpeg' }],
        { is_primary: 'false' },
      );
      expect([400, 422]).toContain(eleventh.status);
    });
  });

  describe('Stage gating', () => {
    test('calling stage/9 before stage/8 done → 422 STAGE_INCOMPLETE', async () => {
      // loginBG(6) is at stage 6 — cannot jump to stage 9
      const { access_token: t6 } = await loginBG(6);
      const res = await multipartPost(`${BASE}/stage/9`, t6,
        [{ field: 'profile_photo', buffer: FAKE_JPEG, filename: 'profile.jpg', contentType: 'image/jpeg' }],
        { address_line1: 'Test', address_city: 'Pune', address_state: 'Maharashtra', address_pincode: '411001' },
      );
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 9 — Profile Photo + Address
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /bodyguards/onboarding/stage/9', () => {
  const VALID_FIELDS = {
    address_line1:           'Flat 4B',
    address_city:            'Pune',
    address_state:           'Maharashtra',
    address_pincode:         '411001',
    permanent_address_line1: '12 Main St',
    permanent_city:          'Lucknow',
    permanent_state:         'Uttar Pradesh',
    permanent_pincode:       '226001',
    preferred_city:          'Mumbai',
    preferred_state:         'Maharashtra',
  };

  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginBG(8));
  });

  test('valid address + profile photo → 200, next_stage "kyc"', async () => {
    const res = await multipartPost(`${BASE}/stage/9`, token,
      [{ field: 'profile_photo', buffer: FAKE_JPEG, filename: 'profile.jpg', contentType: 'image/jpeg' }],
      VALID_FIELDS,
    );
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.next_stage).toBe('kyc');
  });

  test.each(['address_city', 'address_state', 'address_pincode'])(
    'missing %s → 400', async (field) => {
      const fields = { ...VALID_FIELDS };
      delete fields[field];
      const res = await multipartPost(`${BASE}/stage/9`, token,
        [{ field: 'profile_photo', buffer: FAKE_JPEG, filename: 'profile.jpg', contentType: 'image/jpeg' }],
        fields,
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    },
  );

  test('missing profile photo file → 400', async () => {
    const res = await multipartPost(`${BASE}/stage/9`, token, [], VALID_FIELDS);
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /bodyguards/profile
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /bodyguards/profile', () => {
  test('returns full profile with skills, extra_details, certificate_verified', async () => {
    const { access_token } = await loginBG('approved');
    const res = await authGet('/bodyguards/profile', access_token);
    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.first_name).toBeDefined();
    expect(Array.isArray(res.body.skills)).toBe(true);

    const dl = res.body.skills.find((s) => s.skill_id === SKILL.DRIVING_SKILLS || s.skill?.id === SKILL.DRIVING_SKILLS);
    if (dl) {
      expect(dl.certificate_verified).toBeDefined();
      expect(dl.extra_details).toBeDefined();
    }
  });

  test('no auth → 401', async () => {
    const res = await request(app).get('/api/v1/bodyguards/profile');
    expect(res.status).toBe(401);
  });

  test('blocked bodyguard → 423 ACCOUNT_BLOCKED', async () => {
    const { access_token } = await loginUser(INDIA.country_code, '9000000001', 'bodyguard');
    const res = await authGet('/bodyguards/profile', access_token);
    expect(res.status).toBe(423);
    expect(res.body.error_code).toBe('ACCOUNT_BLOCKED');
  });

  test('security_guard JWT → 403 FORBIDDEN', async () => {
    const { access_token: sgToken } = await loginUser(INDIA.country_code, '9021000001', 'security_guard');
    const res = await authGet('/bodyguards/profile', sgToken);
    expect(res.status).toBe(403);
    expect(res.body.error_code).toBe('FORBIDDEN');
  });
});