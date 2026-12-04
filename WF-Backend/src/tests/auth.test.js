/**
 * Wens Force — Authentication API Test Suite
 * Covers: POST /api/v1/auth/{send-otp, verify-otp}
 *
 * NOTE: resend-otp has been merged into send-otp. There is no longer a
 * separate /auth/resend-otp endpoint — calling send-otp again for the same
 * phone IS the resend flow, and the same cooldown / lockout rules apply.
 *
 * Setup:
 *   1. Configure OTP service to return TEST_OTP when NODE_ENV === 'test'.
 *   2. Run: `jest --testPathPattern=auth.test.js`
 *      ESM: NODE_OPTIONS=--experimental-vm-modules jest --testPathPattern=auth.test.js
 */

import request from 'supertest';
import app from '../app.js';
import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

const prismaStore = globalThis.__prismaMock.__store;

// ── Shared seed helper ────────────────────────────────────────────────────────

/**
 * Seeds the full baseline fixture set into the in-memory Prisma store.
 * Called in the outer beforeEach so every test starts from a clean, known state.
 */
function seedBaseFixtures() {
  prismaStore.seed('bodyguard', [
    { id: 1, phone: '9000000001', country_code: '+91', first_name: 'Blocked',   last_name: 'User', approval_status: 'blocked',  current_stage: 1, gender: 'male' },
    { id: 2, phone: '4152000001', country_code: '+1',  first_name: 'Blocked',   last_name: 'User', approval_status: 'blocked',  current_stage: 1, gender: 'male' },
    { id: 3, phone: '7900000001', country_code: '+44', first_name: 'Blocked',   last_name: 'User', approval_status: 'blocked',  current_stage: 1, gender: 'male' },
    { id: 4, phone: '500000001',  country_code: '+971',first_name: 'Blocked',   last_name: 'User', approval_status: 'blocked',  current_stage: 1, gender: 'male' },
    { id: 5, phone: '9700000001', country_code: '+91', first_name: 'Returning', last_name: 'User', approval_status: 'approved', current_stage: 2, gender: 'male' },
    { id: 6, phone: '9400000001', country_code: '+91', first_name: 'Active',    last_name: 'User', approval_status: 'approved', current_stage: 2, gender: 'male' },
    { id: 7, phone: '9100000001', country_code: '+91', first_name: 'LogoutAll', last_name: 'User', approval_status: 'approved', current_stage: 2, gender: 'male' },
  ]);

  prismaStore.seed('vendor', [
    { id: 1, phone: '9500000001', country_code: '+91', first_name: 'Blocked', last_name: 'Vendor', status: 'blocked', current_stage: 1, gender: 'male', vendor_type: 'car_vendor' },
  ]);

  prismaStore.seed('securityGuard', [
    { id: 1, phone: '9300000001', country_code: '+91', first_name: 'CrossEntity', last_name: 'User', approval_status: 'approved', current_stage: 2, gender: 'male' },
    { id: 2, phone: '9200000001', country_code: '+91', first_name: 'Logout',      last_name: 'User', approval_status: 'approved', current_stage: 2, gender: 'male' },
  ]);
}

// ── Global test lifecycle ─────────────────────────────────────────────────────

beforeEach(async () => {
  // Wipe all in-memory data so no test leaks state into another.
  prismaStore.reset();
  seedBaseFixtures();

  // Wipe all OTP-related Redis keys before each test.
  const keys = await redis.keys('otp:*');
  if (keys.length > 0) {
    await redis.del(keys);
  }
});

afterAll(async () => {
  await redis.quit();
});

// ── Fixtures ──────────────────────────────────────────────────────────────────

const VALID_OTP    = env.TEST_OTP;
const OTP_EXPIRY   = Number(env.OTP_EXPIRY_SECONDS);           // 300

const INDIA = { country_code: '+91', phone: '9876543210' };
const USA   = { country_code: '+1',  phone: '4155552671' };

const EXTRA_COUNTRY_CODES = [
  { country_code: '+44',  phone: '7911123456', label: 'UK'        },
  { country_code: '+971', phone: '501234567',  label: 'UAE'       },
  { country_code: '+65',  phone: '91234567',   label: 'Singapore' },
  { country_code: '+61',  phone: '412345678',  label: 'Australia' },
];

const BLOCKED_FIXTURES = [
  { country_code: '+91',  phone: '9000000001', label: 'India' },
  { country_code: '+1',   phone: '4152000001', label: 'USA'   },
  { country_code: '+44',  phone: '7900000001', label: 'UK'    },
  { country_code: '+971', phone: '500000001',  label: 'UAE'   },
];

const DEVICE = {
  device_type:  'android',
  device_id:    'device-default-0001',
  device_label: 'Test Device',
};

// ── POST /auth/send-otp ───────────────────────────────────────────────────────

describe('POST /auth/send-otp', () => {

  describe('Success cases', () => {
    test.each([
      { country_code: '+91',  phone: '9876543210', label: 'India' },
      { country_code: '+1',   phone: '4155552671', label: 'USA'   },
      { country_code: '+44',  phone: '7911123456', label: 'UK'    },
      { country_code: '+971', phone: '501234567',  label: 'UAE'   },
    ])(
      'returns 200 for $label ($country_code)',
      async ({ country_code, phone }) => {
        const res = await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code, phone, user_type: 'bodyguard', ...DEVICE });

        expect([200, 201]).toContain(res.status);
        expect(res.body.success).toBe(true);
        expect(res.body.message).toBe('OTP sent successfully');
        expect(typeof res.body.expires_in).toBe('number');
        expect(res.body.expires_in).toBe(OTP_EXPIRY);
      },
    );

    test('returns 200 with same response shape on second send-otp call after cooldown clears (resend behaviour)', async () => {
      const testPhone = '9876510000';

      const res1 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(res1.status).toBe(200);

      await redis.del(`otp:rate:${testPhone}`);

      const res2 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });

      expect(res2.status).toBe(200);
      expect(res2.body.success).toBe(true);
      expect(res2.body.message).toBe('OTP sent successfully');
      expect(res2.body.expires_in).toBe(OTP_EXPIRY);
    });

    test.each([
      { country_code: '+91', phone: '9876504444', label: 'India' },
      { country_code: '+1',  phone: '4155553333', label: 'USA'   },
    ])(
      'second send-otp call (resend) works for $label ($country_code)',
      async ({ country_code, phone }) => {
        await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code, phone, user_type: 'bodyguard', ...DEVICE });

        await redis.del(`otp:rate:${phone}`);

        const res = await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code, phone, user_type: 'bodyguard', ...DEVICE });

        expect([200, 201]).toContain(res.status);
      },
    );
  });

  describe('Validation errors', () => {
    test('returns 400 VALIDATION_ERROR when phone is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('phone');
    });

    test('returns 400 VALIDATION_ERROR when country_code is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('country_code');
    });

    test('returns 400 VALIDATION_ERROR for an empty string country_code', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '', phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR for country_code missing the + prefix', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '91', phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR for country_code with only "+"', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '+', phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR for country_code with too many digits (+12345)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '+12345', phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR for country_code with letters (+AB)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '+AB', phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when phone number is too short', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: '12345', user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when phone contains non-numeric characters', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: '987654ABCD', user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when user_type is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('user_type');
    });

    test('returns 400 VALIDATION_ERROR when user_type is not one of the allowed enum values', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, user_type: 'admin', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when device_type is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({
          country_code: INDIA.country_code,
          phone:        INDIA.phone,
          user_type:    'bodyguard',
          device_id:    DEVICE.device_id,
          device_label: DEVICE.device_label,
        });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('device_type');
    });

    test('returns 400 VALIDATION_ERROR when device_type is not an allowed enum value', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({
          country_code: INDIA.country_code,
          phone:        INDIA.phone,
          user_type:    'bodyguard',
          device_type:  'windows_phone',
          device_id:    DEVICE.device_id,
          device_label: DEVICE.device_label,
        });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when device_id is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({
          country_code: INDIA.country_code,
          phone:        INDIA.phone,
          user_type:    'bodyguard',
          device_type:  DEVICE.device_type,
          device_label: DEVICE.device_label,
        });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('device_id');
    });

    test('returns 400 VALIDATION_ERROR when device_label is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({
          country_code: INDIA.country_code,
          phone:        INDIA.phone,
          user_type:    'bodyguard',
          device_type:  DEVICE.device_type,
          device_id:    DEVICE.device_id,
        });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
      expect(res.body.details.field).toBe('device_label');
    });

    test('returns 400 when request body is empty', async () => {
      const res = await request(app).post('/api/v1/auth/send-otp').send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Blocked account', () => {
    test.each(BLOCKED_FIXTURES)(
      'returns 423 ACCOUNT_BLOCKED for blocked $label ($country_code) entity',
      async ({ country_code, phone }) => {
        const res = await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code, phone, user_type: 'bodyguard', ...DEVICE });

        expect(res.status).toBe(423);
        expect(res.body.error_code).toBe('ACCOUNT_BLOCKED');
      },
    );
  });

  describe('Rate limiting / OTP cooldown', () => {
    test('returns 429 when second send-otp call is made within 1-minute cooldown', async () => {
      const testPhone = '9876501111';

      const res1 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(res1.status).toBe(200);

      const res2 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });

      expect(res2.status).toBe(429);
      expect(res2.body.error_code).toBe('OTP_RATE_LIMIT');
      expect(typeof res2.body.retry_after).toBe('number');
    });

    test('returns 429 with 1-hour lockout after 3rd OTP is sent', async () => {
      const testPhone = '9876502222';

      for (let i = 0; i < 3; i++) {
        await redis.del(`otp:rate:${testPhone}`);
        const res = await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });

        if (i < 2) {
          expect([200, 201]).toContain(res.status);
        } else {
          expect(res.status).toBe(429);
          expect(res.body.error_code).toBe('OTP_RATE_LIMIT');
          expect(res.body.retry_after).toBeGreaterThan(3000);
        }
      }

      const lockedRes = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(lockedRes.status).toBe(429);
      expect(lockedRes.body.error_code).toBe('OTP_RATE_LIMIT');
    });

    test('returns 429 after 3 resend attempts via send-otp (1-hour lockout after 3rd call)', async () => {
      const testPhone = '9876506666';

      await redis.del(`otp:rate:${testPhone}`);
      const res1 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(res1.status).toBe(200);

      await redis.del(`otp:rate:${testPhone}`);
      const res2 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(res2.status).toBe(200);

      await redis.del(`otp:rate:${testPhone}`);
      const res3 = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });
      expect(res3.status).toBe(429);
      expect(res3.body.error_code).toBe('OTP_RATE_LIMIT');
      expect(res3.body.retry_after).toBeGreaterThan(3000);
    });
  });
});

// ── POST /auth/verify-otp ─────────────────────────────────────────────────────

describe('POST /auth/verify-otp', () => {

  describe('Success cases', () => {
    test('returns 200 and valid tokens for a correct OTP', async () => {
      const phone = '9876511111';

      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone, user_type: 'bodyguard', ...DEVICE });

      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

      expect([200, 201]).toContain(res.status);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.access_token).toBe('string');
      expect(res.body.refresh_token).toBeUndefined();
    });

    test('asks a new client to accept terms and creates the user only after acceptance', async () => {
      const phone = '9811100011';
      const body = {
        country_code: '+91',
        phone,
        user_type: 'client',
        ...DEVICE,
      };

      await request(app).post('/api/v1/auth/send-otp').send(body);

      const pending = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ ...body, otp: VALID_OTP });

      expect(pending.status).toBe(200);
      expect(pending.body.requires_terms_acceptance).toBe(true);
      expect(pending.body.access_token).toBeUndefined();
      expect(prismaStore.findFirst('client', { where: { phone } })).toBeNull();

      const created = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ ...body, otp: VALID_OTP, accepted_terms: true });

      expect(created.status).toBe(201);
      expect(created.body.success).toBe(true);
      expect(typeof created.body.access_token).toBe('string');
      expect(created.body.user.is_new_user).toBe(true);
      expect(created.body.user.user_type).toBe('client');
      expect(prismaStore.findFirst('client', { where: { phone } })).toBeTruthy();

      await redis.set(`otp:value:${phone}`, VALID_OTP, 'EX', 300);

      const again = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ ...body, otp: VALID_OTP });

      expect(again.status).toBe(200);
      expect(again.body.requires_terms_acceptance).toBeUndefined();
      expect(again.body.user.is_new_user).toBe(false);
    }, 20000);
  });

  describe('Validation errors', () => {
    test('returns 400 VALIDATION_ERROR when phone is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when country_code is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ phone: INDIA.phone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when otp is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when otp is not exactly 6 digits', async () => {
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, otp: '12345', user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 VALIDATION_ERROR when device fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, otp: VALID_OTP, user_type: 'bodyguard' });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('VALIDATION_ERROR');
    });

    test('returns 400 OTP_INVALID for an incorrect OTP', async () => {
      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, user_type: 'bodyguard', ...DEVICE });

      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: INDIA.phone, otp: '000000', user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe('OTP_INVALID');
    });

    test('returns 400 for an expired OTP', async () => {
      // No active OTP seeded for this phone — verify must fail as expired/not found.
      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: '+91', phone: '9600000001', otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('returns 400 when the same OTP is submitted a second time (replay attack prevention)', async () => {
      const phone = '9876543210';

      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone, user_type: 'bodyguard', ...DEVICE });

      const firstRes = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });
      expect([200, 201]).toContain(firstRes.status);

      const secondRes = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

      expect(secondRes.status).toBe(400);
      expect(secondRes.body.success).toBe(false);
    });
  });

  describe('Blocked account', () => {
    test.each(BLOCKED_FIXTURES)(
      'returns 423 ACCOUNT_BLOCKED for blocked $label ($country_code) entity',
      async ({ country_code, phone }) => {
        await request(app)
          .post('/api/v1/auth/send-otp')
          .send({ country_code, phone, user_type: 'bodyguard', ...DEVICE });

        const res = await request(app)
          .post('/api/v1/auth/verify-otp')
          .send({ country_code, phone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });

        expect(res.status).toBe(423);
        expect(res.body.error_code).toBe('ACCOUNT_BLOCKED');
      },
    );

    test('returns 423 ACCOUNT_BLOCKED when the entity is blocked (vendor)', async () => {
      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: '+91', phone: '9500000001', user_type: 'vendor', ...DEVICE });

      const res = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: '+91', phone: '9500000001', otp: VALID_OTP, user_type: 'vendor', ...DEVICE });

      expect(res.status).toBe(423);
      expect(res.body.error_code).toBe('ACCOUNT_BLOCKED');
    });
  });

  describe('Rate limiting (max 3 verification attempts in 1 hour)', () => {
    test('returns 429 after 3 incorrect verification attempts (1-hour lockout)', async () => {
      const testPhone = '9876509999';

      await redis.del(
        `otp:rate:${testPhone}`,
        `otp:verify_count:${testPhone}`,
        `otp:verify_block:${testPhone}`,
      );
      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });

      for (let i = 0; i < 3; i++) {
        const res = await request(app)
          .post('/api/v1/auth/verify-otp')
          .send({ country_code: INDIA.country_code, phone: testPhone, otp: '000000', user_type: 'bodyguard', ...DEVICE });

        if (i < 2) {
          expect(res.status).toBe(400);
          expect(res.body.error_code).toBe('OTP_INVALID');
        } else {
          expect(res.status).toBe(429);
          expect(res.body.error_code).toBe('OTP_RATE_LIMIT');
          expect(res.body.retry_after).toBeGreaterThan(3000);
        }
      }

      const res4 = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });
      expect(res4.status).toBe(429);
      expect(res4.body.error_code).toBe('OTP_RATE_LIMIT');
    });

    test('successful verification clears verify rate-limit counters', async () => {
      const testPhone = '9876508888';

      await redis.del(
        `otp:rate:${testPhone}`,
        `otp:verify_count:${testPhone}`,
        `otp:verify_block:${testPhone}`,
      );
      await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, user_type: 'bodyguard', ...DEVICE });

      const failRes = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, otp: '000000', user_type: 'bodyguard', ...DEVICE });
      expect(failRes.status).toBe(400);

      const countBefore = await redis.get(`otp:verify_count:${testPhone}`);
      expect(Number(countBefore)).toBe(1);

      const successRes = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ country_code: INDIA.country_code, phone: testPhone, otp: VALID_OTP, user_type: 'bodyguard', ...DEVICE });
      expect([200, 201]).toContain(successRes.status);

      const countAfter = await redis.get(`otp:verify_count:${testPhone}`);
      expect(countAfter).toBeNull();
    });
  });
});

describe('multi-device refresh tokens', () => {
  const phone = '9876512345';
  const body = { country_code: '+91', phone, user_type: 'bodyguard', ...DEVICE };

  async function login() {
    await redis.set(`otp:value:${phone}`, VALID_OTP, 'EX', 300);
    return request(app).post('/api/v1/auth/verify-otp').send({ ...body, otp: VALID_OTP });
  }

  test('login, refresh, and logout touch only this device', async () => {
    await request(app).post('/api/v1/auth/send-otp').send(body);

    const first = await login();
    const second = await login();

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(first.body.user.refresh_tokens).toBeUndefined();
    expect(first.body.user.refreshTokens).toBeUndefined();
    expect(typeof first.body.accessToken).toBe('string');
    expect(typeof second.body.refreshToken).toBe('string');
    expect(first.body.refreshToken).not.toBe(second.body.refreshToken);

    const stored = prismaStore.findMany('refreshToken', { where: { entity_id: first.body.user.id } });
    expect(stored).toHaveLength(2);
    expect(stored.map((entry) => entry.token)).toEqual([
      first.body.refreshToken,
      second.body.refreshToken,
    ]);

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: first.body.refreshToken });

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(first.body.refreshToken);

    const afterRefresh = prismaStore.findMany('refreshToken', { where: { entity_id: first.body.user.id } });
    const refreshTokens = afterRefresh.map((entry) => entry.token);
    expect(refreshTokens).toHaveLength(2);
    expect(refreshTokens).toContain(second.body.refreshToken);
    expect(refreshTokens).not.toContain(first.body.refreshToken);
    expect(refreshTokens).toContain(refreshed.body.refreshToken);

    const stale = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: first.body.refreshToken });
    expect(stale.status).toBe(401);

    const loggedOut = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${second.body.accessToken}`)
      .send({ refreshToken: second.body.refreshToken });
    expect(loggedOut.status).toBe(200);

    const afterLogout = prismaStore.findMany('refreshToken', { where: { entity_id: first.body.user.id } });
    const remaining = afterLogout.map((entry) => entry.token);
    expect(remaining).toEqual([refreshed.body.refreshToken]);

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.refresh_tokens).toBeUndefined();
  });
});
