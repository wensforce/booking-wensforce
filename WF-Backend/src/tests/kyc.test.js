/**
 * @file tests/kyc.test.js
 * @description KYC API test suite — v6 (4 stages: Bank → PAN → Aadhaar → UPI).
 *
 * Covers:
 *   POST /api/v1/kyc/stage/1  (bank account — penny drop)
 *   POST /api/v1/kyc/stage/2  (PAN card — Cashfree name match)
 *   POST /api/v1/kyc/stage/3  (Aadhaar — Cashfree name + address match)
 *   POST /api/v1/kyc/stage/4  (UPI ID — final stage)
 *   GET  /api/v1/kyc/status
 *
 * V6 changes from docx (v5):
 *   - Driving license moved OUT of KYC → verified via Cashfree at stage 7 cert upload
 *   - KYC is now 4 stages only (was 5)
 *   - stage/4 = UPI (NOT driving license)
 *   - `driving_license_verified` must NOT appear in status response
 *   - Aadhaar OR PAN required (not both); stage 4 gate checks at least one
 *
 * Mocking: same as bodyguard.onboarding.test.js
 */

import request from 'supertest';
import app     from '../app.js';
import { redis } from '../config/redis.js';
import {
  INDIA,
  FAKE_JPEG,
  FAKE_PDF,
  FAKE_5MB_PLUS,
  seedBaseFixtures,
} from './__fixtures__/index.js';
import { loginUser, authGet, authPost, multipartPost } from './__helpers__/index.js';

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('../utils/s3.service.js', () => ({
  uploadToS3:    jest.fn().mockResolvedValue('mocked/kyc/key.webp'),
  getSignedUrl:  jest.fn().mockResolvedValue('https://s3.example.com/kyc-url'),
  getSignedUrls: jest.fn().mockResolvedValue({}),
  deleteFromS3:  jest.fn().mockResolvedValue(undefined),
  s3Keys: {
    kycPan:          jest.fn((type, id) => `kyc/${type}/${id}/pan_ts`),
    kycAadhaarFront: jest.fn((type, id) => `kyc/${type}/${id}/aadhaar_front_ts`),
    kycAadhaarBack:  jest.fn((type, id) => `kyc/${type}/${id}/aadhaar_back_ts`),
    bodyguardProfile: jest.fn((id) => `bodyguards/${id}/profile_ts`),
    bodyguardPhoto:   jest.fn((id) => `bodyguards/${id}/photos/ts`),
    bodyguardCert:    jest.fn((id, s) => `bodyguards/${id}/certificates/${s}_ts`),
    sgProfile:        jest.fn((id) => `security-guards/${id}/profile_ts`),
    sgCert:           jest.fn((id, s) => `security-guards/${id}/certificates/${s}_ts`),
    vendorProfile:    jest.fn((id) => `vendors/${id}/profile_ts`),
  },
}));

jest.mock('../utils/cashfree.service.js', () => ({
  verifyDrivingLicense: jest.fn().mockResolvedValue({ status: 'VALID', name: 'Rajesh Kumar' }),
  verifyBankAccount:    jest.fn().mockResolvedValue({ account_status: 'VALID', name_at_bank: 'RAJESH KUMAR' }),
  verifyPan:            jest.fn().mockResolvedValue({ status: 'VALID', name: 'Rajesh Kumar' }),
  verifyAadhaar:        jest.fn().mockResolvedValue({
    status: 'VALID',
    name:   'Rajesh Kumar',
    address: { state: 'Maharashtra', pincode: '411001' },
  }),
}));

jest.mock('../utils/encryption.js', () => ({
  encrypt:           jest.fn((v) => `ENCRYPTED:${v}`),
  decrypt:           jest.fn((v) => v.replace('ENCRYPTED:', '')),
  maskAadhaar:       jest.fn((n) => `XXXX-XXXX-${n.slice(-4)}`),
  maskPan:           jest.fn((p) => `${p.slice(0, 2)}***${p.slice(5)}`),
  maskAccountNumber: jest.fn((n) => `XXXX${n.slice(-4)}`),
}));

// ─── Lifecycle ────────────────────────────────────────────────────────────────

const store = globalThis.__prismaMock.__store;
const BASE  = '/kyc';

beforeEach(async () => {
  seedBaseFixtures(store);
  const keys = await redis.keys('otp:*');
  if (keys.length) await redis.del(keys);
});

afterAll(async () => {
  await redis.quit();
});

// ─── Login helpers ────────────────────────────────────────────────────────────

/** Bodyguard id=12 — onboarding complete (stage 10), bank KYC already done. */
async function loginStage9BG() {
  return loginUser(INDIA.country_code, '9012000001', 'bodyguard');
}

/** Bodyguard id=13 — onboarding complete + full approved KYC. */
async function loginApprovedBG() {
  return loginUser(INDIA.country_code, '9013000001', 'bodyguard');
}

/** Security guard id=31 — onboarding complete (stage 9). */
async function loginCompleteSG() {
  return loginUser(INDIA.country_code, '9031000001', 'security_guard');
}

/** Vendor id=40 — onboarding complete (stage 3). */
async function loginVendor() {
  return loginUser(INDIA.country_code, '9040000001', 'vendor');
}

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 1 — Bank Account (Penny Drop)
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /kyc/stage/1 — Bank Details', () => {
  const VALID = { bank_account_number: '1234567890', bank_ifsc: 'SBIN0001234' };

  describe('Success', () => {
    test('valid bank details → 200, kyc_id returned, next_stage 2', async () => {
      const { access_token } = await loginStage9BG();
      const res = await authPost(`${BASE}/stage/1`, access_token, VALID);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.kyc_id).toBe('number');
      expect(res.body.next_stage).toBe(2);
    });

    test('creates KYC row tagged entity_type = "bodyguard"', async () => {
      const { access_token } = await loginStage9BG();
      await authPost(`${BASE}/stage/1`, access_token, VALID);
      // The KYC record for bodyguard entity_id=12 should now exist in store
      const kycRow = store.kyc?.find((k) => k.entity_type === 'bodyguard' && k.entity_id === 12);
      expect(kycRow).toBeDefined();
    });

    test('re-submission updates bank details without breaking status', async () => {
      const { access_token } = await loginApprovedBG();
      const res = await authPost(`${BASE}/stage/1`, access_token, {
        bank_account_number: '9999999999',
        bank_ifsc:           'HDFC0001234',
      });
      expect(res.status).toBe(200);
    });

    test('vendor can submit bank details → 200', async () => {
      const { access_token } = await loginVendor();
      const res = await authPost(`${BASE}/stage/1`, access_token, VALID);
      expect(res.status).toBe(200);
    });

    test('security guard can submit bank details → 200', async () => {
      const { access_token } = await loginCompleteSG();
      const res = await authPost(`${BASE}/stage/1`, access_token, VALID);
      expect(res.status).toBe(200);
      // KYC row tagged entity_type = 'security_guard'
      const kycRow = store.kyc?.find((k) => k.entity_type === 'security_guard' && k.entity_id === 31);
      expect(kycRow).toBeDefined();
    });
  });

  describe('Validation', () => {
    /** @type {string} */
    let token;

    beforeEach(async () => {
      ({ access_token: token } = await loginStage9BG());
    });

    test('missing bank_account_number → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, { bank_ifsc: 'SBIN0001234' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('bank_account_number');
    });

    test('missing bank_ifsc → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, { bank_account_number: '1234567890' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('bank_ifsc');
    });

    test('invalid IFSC format → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, {
        bank_account_number: '1234567890', bank_ifsc: 'INVALID',
      });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('bank_account_number too short (< 9 digits) → 400 VALIDATION_ERROR', async () => {
      const res = await authPost(`${BASE}/stage/1`, token, {
        bank_account_number: '123', bank_ifsc: 'SBIN0001234',
      });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Auth', () => {
    test('no Authorization → 401', async () => {
      const res = await request(app).post('/api/v1/kyc/stage/1').send(VALID);
      expect(res.status).toBe(401);
    });

    test('bodyguard with incomplete onboarding → 422 ONBOARDING_INCOMPLETE', async () => {
      // Bodyguard at stage 6 (not yet onboarding complete)
      const { access_token } = await loginUser(INDIA.country_code, '9008000001', 'bodyguard');
      const res = await authPost(`${BASE}/stage/1`, access_token, VALID);
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('ONBOARDING_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 2 — PAN Card
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /kyc/stage/2 — PAN Card', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginStage9BG());
    // Complete stage 1 first
    await authPost(`${BASE}/stage/1`, token, {
      bank_account_number: '1234567890', bank_ifsc: 'SBIN0001234',
    });
  });

  describe('Success', () => {
    test('valid PAN + JPEG → 200, next_stage 3', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(3);
    });

    test('PDF accepted for PAN image → 200', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_PDF, filename: 'pan.pdf', contentType: 'application/pdf' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      expect(res.status).toBe(200);
    });

    test('PAN number stored masked (AB***1234F, not raw)', async () => {
      await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      const kycRow = store.kyc?.find((k) => k.entity_type === 'bodyguard' && k.entity_id === 12);
      // Must NOT store the raw PAN — must be masked
      expect(kycRow?.pan_card_number).not.toBe('ABCDE1234F');
    });
  });

  describe('Validation', () => {
    test('invalid PAN format → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE12' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('missing pan_card_number → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        {},
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('missing image file → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token, [], { pan_card_number: 'ABCDE1234F' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('image over 10 MB → 413', async () => {
      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_5MB_PLUS, filename: 'big.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      expect(res.status).toBe(413);
    });
  });

  describe('Business rules', () => {
    test('PAN name mismatch → 422 PAN_NAME_MISMATCH', async () => {
      const { verifyPan } = await import('../utils/cashfree.service.js');
      verifyPan.mockResolvedValueOnce({ status: 'VALID', name: 'Completely Different Name' });

      const res = await multipartPost(`${BASE}/stage/2`, token,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('PAN_NAME_MISMATCH');
    });

    test('stage 1 not done → 422 STAGE_INCOMPLETE', async () => {
      // Use a different bodyguard that hasn't done bank verification
      const { access_token: freshToken } = await loginApprovedBG();
      // Reset approved BG's KYC to remove bank verification
      const kycRow = store.kyc?.find((k) => k.entity_id === 13);
      if (kycRow) kycRow.bank_account_verified = 'pending';

      const res = await multipartPost(`${BASE}/stage/2`, freshToken,
        [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
        { pan_card_number: 'ABCDE1234F' },
      );
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 3 — Aadhaar Card
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /kyc/stage/3 — Aadhaar Card', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginStage9BG());
    // Complete stage 1
    await authPost(`${BASE}/stage/1`, token, {
      bank_account_number: '1234567890', bank_ifsc: 'SBIN0001234',
    });
  });

  describe('Success', () => {
    test('valid Aadhaar + front + back → 200, next_stage 4', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(200);
      expect(res.body.next_stage).toBe(4);
    });

    test('Aadhaar stored masked (XXXX-XXXX-XXXX, not raw)', async () => {
      await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234' },
      );
      const kycRow = store.kyc?.find((k) => k.entity_type === 'bodyguard' && k.entity_id === 12);
      // Stored number must be masked, must NOT equal raw input
      expect(kycRow?.aadhaar_number).not.toBe('123456781234');
      // Must follow XXXX-XXXX-XXXX pattern
      expect(kycRow?.aadhaar_number).toMatch(/^XXXX-XXXX-\d{4}$/);
    });

    test('Aadhaar accepted when PAN was NOT submitted first (PAN is optional)', async () => {
      // Stage 3 only requires stage 1 (bank), NOT stage 2 (PAN)
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(200);
    });

    test('DL field in body is ignored (v6 — DL removed from KYC)', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234', driving_license_number: 'MH0120150012345' },
      );
      // Extra field driving_license_number is stripped (stripUnknown: true) — request still 200
      expect(res.status).toBe(200);
    });
  });

  describe('Validation', () => {
    test('missing aadhaar_number → 400 VALIDATION_ERROR', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        {},
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('invalid Aadhaar number (not 12 digits) → 400', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '1234' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('missing aadhaar_front → 400', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [{ field: 'aadhaar_back', buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' }],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('missing aadhaar_back → 400', async () => {
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [{ field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' }],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Business rules', () => {
    test('Aadhaar name mismatch → 422 AADHAAR_NAME_MISMATCH', async () => {
      const { verifyAadhaar } = await import('../utils/cashfree.service.js');
      verifyAadhaar.mockResolvedValueOnce({
        status: 'VALID', name: 'Completely Different Person',
        address: { state: 'Maharashtra', pincode: '411001' },
      });
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('AADHAAR_NAME_MISMATCH');
    });

    test('Aadhaar address mismatch → 422 AADHAAR_ADDRESS_MISMATCH', async () => {
      const { verifyAadhaar } = await import('../utils/cashfree.service.js');
      verifyAadhaar.mockResolvedValueOnce({
        status: 'VALID', name: 'Rajesh Kumar',
        address: { state: 'Kerala', pincode: '695001' }, // different state + pincode
      });
      const res = await multipartPost(`${BASE}/stage/3`, token,
        [
          { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
          { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
        ],
        { aadhaar_number: '123456781234' },
      );
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('AADHAAR_ADDRESS_MISMATCH');
    });
  });

  describe('V6 — Driving license removed from KYC', () => {
    test('no /kyc/stage/4 for driving license — stage/4 is UPI (sends file → 400 or 415)', async () => {
      const { access_token: at } = await loginApprovedBG();
      const res = await multipartPost(`${BASE}/stage/4`, at,
        [{ field: 'driving_license', buffer: FAKE_PDF, filename: 'dl.pdf', contentType: 'application/pdf' }],
        { driving_license_number: 'MH0120150012345', driving_license_expiry: '2031-06-15' },
      );
      // Stage 4 expects JSON body (upi_id), not a file → should fail
      expect([400, 415, 422]).toContain(res.status);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAGE 4 — UPI ID (Final Stage in v6)
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /kyc/stage/4 — UPI ID', () => {
  /** @type {string} */
  let token;

  beforeEach(async () => {
    ({ access_token: token } = await loginStage9BG());
    // Complete stages 1–3
    await authPost(`${BASE}/stage/1`, token, { bank_account_number: '1234567890', bank_ifsc: 'SBIN0001234' });
    await multipartPost(`${BASE}/stage/2`, token,
      [{ field: 'pan_card_image', buffer: FAKE_JPEG, filename: 'pan.jpg', contentType: 'image/jpeg' }],
      { pan_card_number: 'ABCDE1234F' },
    );
    await multipartPost(`${BASE}/stage/3`, token,
      [
        { field: 'aadhaar_front', buffer: FAKE_JPEG, filename: 'af.jpg', contentType: 'image/jpeg' },
        { field: 'aadhaar_back',  buffer: FAKE_JPEG, filename: 'ab.jpg', contentType: 'image/jpeg' },
      ],
      { aadhaar_number: '123456781234' },
    );
  });

  describe('Success', () => {
    test.each(['9876543210@okaxis', '9876543210@ybl', 'name@upi', 'test.user@oksbi'])(
      'valid UPI "%s" → 200, overall_verified pending', async (upi_id) => {
        const res = await authPost(`${BASE}/stage/4`, token, { upi_id });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      },
    );

    test('double-submit stage 4 updates UPI, does NOT create duplicate KYC row', async () => {
      await authPost(`${BASE}/stage/4`, token, { upi_id: '1111@upi' });
      await authPost(`${BASE}/stage/4`, token, { upi_id: '2222@upi' });
      const kycRows = store.kyc?.filter((k) => k.entity_type === 'bodyguard' && k.entity_id === 12);
      expect(kycRows).toHaveLength(1);
    });
  });

  describe('Validation', () => {
    test('missing upi_id → 400', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, {});
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('upi_id');
    });

    test('invalid UPI format → 400', async () => {
      const res = await authPost(`${BASE}/stage/4`, token, { upi_id: 'not-a-upi-id' });
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Business rules', () => {
    test('stage 4 without PAN OR Aadhaar → 422 STAGE_INCOMPLETE', async () => {
      // Use a fresh BG who only has bank verified
      const { access_token: freshToken } = await loginApprovedBG();
      const kycRow = store.kyc?.find((k) => k.entity_id === 13);
      if (kycRow) {
        kycRow.pan_verified     = 'pending';
        kycRow.aadhaar_verified = 'pending';
      }
      const res = await authPost(`${BASE}/stage/4`, freshToken, { upi_id: '9876543210@okaxis' });
      expect(res.status).toBe(422);
      expect(res.body.error_code).toBe('STAGE_INCOMPLETE');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /kyc/status
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /kyc/status', () => {
  test('approved bodyguard — returns all verification statuses', async () => {
    const { access_token } = await loginApprovedBG();
    const res = await authGet(`${BASE}/status`, access_token);
    expect(res.status).toBe(200);
    expect(res.body.kyc_id).toBeDefined();
    expect(res.body.bank_account_verified).toBeDefined();
    expect(res.body.pan_verified).toBeDefined();
    expect(res.body.aadhaar_verified).toBeDefined();
    expect(res.body.overall_verified).toBeDefined();
  });

  test('v6: driving_license_verified NOT in status response', async () => {
    const { access_token } = await loginApprovedBG();
    const res = await authGet(`${BASE}/status`, access_token);
    expect(res.status).toBe(200);
    expect(res.body.driving_license_verified).toBeUndefined();
    expect(res.body.driving_license_number).toBeUndefined();
  });

  test('Aadhaar number in status is masked (XXXX-XXXX-XXXX), not raw', async () => {
    const { access_token } = await loginApprovedBG();
    const res = await authGet(`${BASE}/status`, access_token);
    expect(res.status).toBe(200);
    if (res.body.aadhaar_masked_number) {
      // Must follow masked pattern
      expect(res.body.aadhaar_masked_number).toMatch(/^XXXX-XXXX-\d{4}$/);
    }
  });

  test('entity without KYC → 200 with kyc_started false (or 404)', async () => {
    const { access_token } = await loginUser(INDIA.country_code, '9001000001', 'bodyguard');
    const res = await authGet(`${BASE}/status`, access_token);
    // Onboarding incomplete for bodyguard at stage 0 → 422
    // OR if they're at KYC-ready stage but no KYC record → 200 with kyc_started false
    expect([200, 404, 422]).toContain(res.status);
  });

  test('security guard KYC status is isolated from bodyguard KYC', async () => {
    const { access_token: bgToken } = await loginApprovedBG();     // entity_id=13 bodyguard
    const { access_token: sgToken } = await loginCompleteSG();      // entity_id=31 security_guard

    const bgStatus = await authGet(`${BASE}/status`, bgToken);
    const sgStatus = await authGet(`${BASE}/status`, sgToken);

    expect(bgStatus.status).toBe(200);
    // SG has no KYC record in fixture → 200 with kyc_started false, OR 404
    expect([200, 404]).toContain(sgStatus.status);

    if (sgStatus.status === 200 && bgStatus.status === 200) {
      // They must be different records
      expect(bgStatus.body.kyc_id).not.toEqual(sgStatus.body.kyc_id);
    }
  });

  test('vendor can check their own KYC status', async () => {
    const { access_token } = await loginVendor();
    const res = await authGet(`${BASE}/status`, access_token);
    expect(res.status).toBe(200);
    expect(res.body.overall_verified).toBeDefined();
  });

  test('no Authorization → 401', async () => {
    const res = await request(app).get('/api/v1/kyc/status');
    expect(res.status).toBe(401);
  });
});