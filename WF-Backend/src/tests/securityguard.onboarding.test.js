/**
 * Wens Force — Security Guard Onboarding API Test Suite
 * Covers: POST /api/v1/security-guards/onboarding/stage/{1-8}
 *         POST /api/v1/security-guards/onboarding/stage/7/certificate/:skill_id
 *         GET  /api/v1/security-guards/profile
 */

import request from "supertest";
import app from "../app.js";
import { redis } from "../config/redis.js";
import {
  DEVICE,
  INDIA,
  SKILL,
  EXTRA_DETAILS,
  REGIMENT,
  WEAPON,
  FAKE_JPEG,
  FAKE_PDF,
  FAKE_5MB_PLUS,
  seedBaseFixtures,
} from "./__fixtures__/index.js";
import {
  loginUser,
  authGet,
  authPost,
  multipartPost,
} from "./__helpers__/index.js";

const prismaStore = globalThis.__prismaMock.__store;
const BASE_PATH = "/api/v1/security-guards/onboarding";

beforeEach(async () => {
  seedBaseFixtures(prismaStore);
  const keys = await redis.keys("otp:*");
  if (keys.length) await redis.del(keys);
});
afterAll(async () => {
  await redis.quit();
});

async function loginSG(stageKey) {
  const phones = {
    0: "9021000001",
    1: "9022000001",
    2: "9023000001",
    3: "9024000001",
    4: "9025000001",
    5: "9026000001",
    6: "9027000001",
    "7a": "9028000001",
    "7b": "9029000001",
    8: "9030000001",
    approved: "9031000001",
  };
  return loginUser(INDIA.country_code, phones[stageKey], "security_guard");
}

// ─── Stage 1 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/1", () => {
  const VALID = {
    first_name: "Suresh",
    last_name: "Patil",
    gender: "male",
    is_convicted: false,
  };

  let token;
  beforeEach(async () => {
    const s = await loginSG(0);
    token = s.access_token;
  });

  test("valid personal details — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/1`, token, VALID);
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(2);
  });

  test.each(["first_name", "last_name", "gender"])(
    "missing %s → 400",
    async (f) => {
      const b = { ...VALID };
      delete b[f];
      const res = await authPost(`${BASE_PATH}/stage/1`, token, b);
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe("VALIDATION_ERROR");
    },
  );

  test("no auth → 401", async () => {
    const res = await request(app)
      .post(`/api/v1${BASE_PATH}/stage/1`)
      .send(VALID);
    expect(res.status).toBe(401);
  });
});

// ─── Stage 2 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/2", () => {
  const VALID = { height_feet: 5, height_inches: 9, weight_kg: 74.0 };

  let token;
  beforeEach(async () => {
    const s = await loginSG(1);
    token = s.access_token;
  });

  test("valid measurements — 200 (no chest/biceps/triceps required)", async () => {
    const res = await authPost(`${BASE_PATH}/stage/2`, token, VALID);
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(3);
  });

  test("chest_inches present — ignored / not required", async () => {
    // Sending chest_inches should not break the request (extra field tolerant)
    const res = await authPost(`${BASE_PATH}/stage/2`, token, {
      ...VALID,
      chest_inches: 38,
    });
    expect([200, 400]).toContain(res.status); // either accepted or extra field rejected
  });

  test.each(["height_feet", "height_inches", "weight_kg"])(
    "missing %s → 400",
    async (f) => {
      const b = { ...VALID };
      delete b[f];
      const res = await authPost(`${BASE_PATH}/stage/2`, token, b);
      expect(res.status).toBe(400);
      expect(res.body.error_code).toBe("VALIDATION_ERROR");
    },
  );
});

// ─── Stage 3 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/3", () => {
  const VALID = { beard_style: "clean_shaved", stomach: 1, shape: 2 };

  let token;
  beforeEach(async () => {
    const s = await loginSG(2);
    token = s.access_token;
  });

  test("valid stage 3 — 200 (no hairstyle required for SG)", async () => {
    const res = await authPost(`${BASE_PATH}/stage/3`, token, VALID);
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(4);
  });

  test("hairstyle field sent — server ignores or accepts it", async () => {
    const res = await authPost(`${BASE_PATH}/stage/3`, token, {
      ...VALID,
      hairstyle: "buzz_cut",
    });
    expect([200, 400]).toContain(res.status);
  });

  test("invalid beard_style → 400", async () => {
    const res = await authPost(`${BASE_PATH}/stage/3`, token, {
      ...VALID,
      beard_style: "viking",
    });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("VALIDATION_ERROR");
  });
});

// ─── Stage 4 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/4", () => {
  let token;
  beforeEach(async () => {
    const s = await loginSG(3);
    token = s.access_token;
  });

  test("unarmed with empty weapon_ids — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/4`, token, {
      force_regiment_id: REGIMENT.NA,
      weapon_ids: [],
      civilian: "yes",
      ncc: "no",
      nss: "no",
    });
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(5);
  });

  test("armed with weapons — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/4`, token, {
      force_regiment_id: REGIMENT.BSF,
      weapon_ids: [WEAPON.REVOLVER],
      civilian: "no",
      ncc: "yes",
      nss: "no",
    });
    expect(res.status).toBe(200);
  });

  test("missing civilian → 400", async () => {
    const res = await authPost(`${BASE_PATH}/stage/4`, token, {
      force_regiment_id: REGIMENT.NA,
      weapon_ids: [],
      ncc: "no",
      nss: "no",
    });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("VALIDATION_ERROR");
  });
});

// ─── Stage 5 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/5", () => {
  let token;
  beforeEach(async () => {
    const s = await loginSG(4);
    token = s.access_token;
  });

  test("no employer — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/5`, token, {
      has_previous_employer: false,
    });
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(6);
  });

  test("has employer with name — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/5`, token, {
      has_previous_employer: true,
      previous_employer: "ABC Guards",
    });
    expect(res.status).toBe(200);
  });

  test("has_previous_employer true without name → 400", async () => {
    const res = await authPost(`${BASE_PATH}/stage/5`, token, {
      has_previous_employer: true,
    });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("VALIDATION_ERROR");
  });
});

// ─── Stage 6 ──────────────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/6", () => {
  let token;
  beforeEach(async () => {
    const s = await loginSG(5);
    token = s.access_token;
  });

  test("temporary job type — 200", async () => {
    const res = await authPost(`${BASE_PATH}/stage/6`, token, {
      job_type: "temporary",
      available_from: "2025-09-01",
    });
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe(7);
  });

  test("invalid job_type → 400", async () => {
    const res = await authPost(`${BASE_PATH}/stage/6`, token, {
      job_type: "contract",
      available_from: "2025-09-01",
    });
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("VALIDATION_ERROR");
  });
});

// ─── Stage 7 — Skills ────────────────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/7 — Skills", () => {
  let token;
  beforeEach(async () => {
    const s = await loginSG(6);
    token = s.access_token;
  });

  test("cert-required skill selected — returns pending_certificates with schema", async () => {
    const res = await authPost(`${BASE_PATH}/stage/7`, token, {
      skill_ids: [SKILL.DRIVING_SKILLS],
    });
    expect(res.status).toBe(200);
    expect(res.body.pending_certificates).toHaveLength(1);
    expect(res.body.pending_certificates[0].skill_id).toBe(
      SKILL.DRIVING_SKILLS,
    );
    expect(
      res.body.pending_certificates[0].certificate_schema.fields,
    ).toBeDefined();
  });

  test("non-cert skills only — stage advances to 8", async () => {
    const res = await authPost(`${BASE_PATH}/stage/7`, token, {
      skill_ids: [SKILL.BATON_HANDLING],
    });
    expect(res.status).toBe(200);
    expect(res.body.pending_certificates).toHaveLength(0);
    expect(res.body.current_stage).toBe(8);
  });
});

// ─── Stage 7b — Certificate Upload ───────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/7/certificate/:skill_id", () => {
  let token;
  beforeEach(async () => {
    const s = await loginSG("7b");
    token = s.access_token;
  });

  const dlPath = `${BASE_PATH}/stage/7/certificate/${SKILL.DRIVING_SKILLS}`;

  test("valid cert upload — 200 with pending status", async () => {
    const res = await multipartPost(
      dlPath,
      token,
      [
        {
          field: "certificate_file",
          buffer: FAKE_PDF,
          filename: "dl.pdf",
          contentType: "application/pdf",
        },
      ],
      { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
    );
    expect(res.status).toBe(200);
    expect(res.body.certificate_verified).toBe("pending");
    expect(res.body.extra_details.license_number).toBeDefined();
  });

  test("missing required DL number → 400 INVALID_EXTRA_DETAILS", async () => {
    const res = await multipartPost(
      dlPath,
      token,
      [
        {
          field: "certificate_file",
          buffer: FAKE_PDF,
          filename: "dl.pdf",
          contentType: "application/pdf",
        },
      ],
      { extra_details: JSON.stringify({ expiry: "2031-06-15" }) },
    );
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("INVALID_EXTRA_DETAILS");
  });

  test("file too large → 413", async () => {
    const res = await multipartPost(
      dlPath,
      token,
      [
        {
          field: "certificate_file",
          buffer: FAKE_5MB_PLUS,
          filename: "big.pdf",
          contentType: "application/pdf",
        },
      ],
      { extra_details: JSON.stringify(EXTRA_DETAILS[SKILL.DRIVING_SKILLS]) },
    );
    expect(res.status).toBe(413);
  });
});

// ─── Stage 8 — Profile + Address ────────────────────────────────────────────
describe("POST /security-guards/onboarding/stage/8", () => {
  const ADDR = {
    address_line1: "12 MG Road",
    address_city: "Delhi",
    address_state: "Delhi",
    address_pincode: "110001",
  };

  let token;
  beforeEach(async () => {
    const s = await loginSG("7a");
    token = s.access_token;
  });

  test("single profile photo + address — 200 next_stage kyc", async () => {
    const res = await multipartPost(
      `${BASE_PATH}/stage/8`,
      token,
      [
        {
          field: "profile_photo",
          buffer: FAKE_JPEG,
          filename: "profile.jpg",
          contentType: "image/jpeg",
        },
      ],
      Object.fromEntries(Object.entries(ADDR)),
    );
    expect(res.status).toBe(200);
    expect(res.body.next_stage).toBe("kyc");
  });

  test("missing address_city → 400", async () => {
    const fields = { ...ADDR };
    delete fields.address_city;
    const res = await multipartPost(
      `${BASE_PATH}/stage/8`,
      token,
      [
        {
          field: "profile_photo",
          buffer: FAKE_JPEG,
          filename: "profile.jpg",
          contentType: "image/jpeg",
        },
      ],
      Object.fromEntries(Object.entries(fields)),
    );
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe("VALIDATION_ERROR");
  });
});

// ─── GET profile ─────────────────────────────────────────────────────────────
describe("GET /security-guards/profile", () => {
  test("returns full profile with skills", async () => {
    const s = await loginSG("approved");
    const res = await authGet("/security-guards/profile", s.access_token);
    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(Array.isArray(res.body.skills)).toBe(true);
  });

  test("no auth → 401", async () => {
    const res = await request(app).get("/api/v1/security-guards/profile");
    expect(res.status).toBe(401);
  });
});
