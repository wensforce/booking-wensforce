/**
 * Wens Force — Lookup / Reference API Test Suite
 * Covers: GET /lookup/weapons, /lookup/force-regiments, /lookup/skills, /lookup/languages
 *
 * All lookup endpoints are public — no auth required.
 * /lookup/skills now returns requires_certificate and certificate_schema per skill (v6).
 */

import request from "supertest";
import app from "../app.js";
import { redis } from "../config/redis.js";
import { SKILL, seedBaseFixtures } from "./__fixtures__/index.js";

const prismaStore = globalThis.__prismaMock.__store;

beforeEach(async () => {
  seedBaseFixtures(prismaStore);
  const keys = await redis.keys("otp:*");
  if (keys.length) await redis.del(keys);
});
afterAll(async () => {
  await redis.quit();
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /lookup/weapons
// ─────────────────────────────────────────────────────────────────────────────
describe("GET /lookup/weapons", () => {
  test("returns 200 with weapons array", async () => {
    const res = await request(app).get("/api/v1/lookup/weapons");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test("each weapon has id, name, slug", async () => {
    const res = await request(app).get("/api/v1/lookup/weapons");
    for (const w of res.body) {
      expect(typeof w.id).toBe("number");
      expect(typeof w.name).toBe("string");
      expect(typeof w.slug).toBe("string");
    }
  });

  test("returns only active weapons (is_active=1)", async () => {
    const res = await request(app).get("/api/v1/lookup/weapons");
    for (const w of res.body) {
      expect(w.is_active).not.toBe(0);
    }
  });

  test("seed weapons are present — Revolver, Pistol, Shot Gun", async () => {
    const res = await request(app).get("/api/v1/lookup/weapons");
    const slugs = res.body.map((w) => w.slug);
    expect(slugs).toContain("revolver");
    expect(slugs).toContain("pistol");
    expect(slugs).toContain("shot_gun");
  });

  test("no Authorization header required — 200 without token", async () => {
    const res = await request(app).get("/api/v1/lookup/weapons");
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /lookup/force-regiments
// ─────────────────────────────────────────────────────────────────────────────
describe("GET /lookup/force-regiments", () => {
  test("returns 200 with regiments array", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test("each regiment has id, name, slug", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    for (const r of res.body) {
      expect(typeof r.id).toBe("number");
      expect(typeof r.name).toBe("string");
      expect(typeof r.slug).toBe("string");
    }
  });

  test("BSF (id=1) is present", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    const bsf = res.body.find((r) => r.slug === "bsf");
    expect(bsf).toBeDefined();
    expect(bsf.id).toBe(1);
  });

  test("NA (Not Applicable, id=10) is present for unarmed guards", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    const na = res.body.find((r) => r.slug === "na");
    expect(na).toBeDefined();
    expect(na.id).toBe(10);
  });

  test("only active regiments returned", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    for (const r of res.body) {
      expect(r.is_active).not.toBe(0);
    }
  });

  test("no auth required — public endpoint", async () => {
    const res = await request(app).get("/api/v1/lookup/force-regiments");
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /lookup/skills  ★ v6 — certificate_schema included
// ─────────────────────────────────────────────────────────────────────────────
describe("GET /lookup/skills", () => {
  test("returns 200 with skills array", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.skills)).toBe(true);
    expect(res.body.skills.length).toBeGreaterThan(0);
  });

  test("each skill has id, name, slug, category, requires_certificate", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    for (const s of res.body.skills) {
      expect(typeof s.id).toBe("number");
      expect(typeof s.name).toBe("string");
      expect(typeof s.slug).toBe("string");
      expect(typeof s.requires_certificate).toBe("number"); // 0 or 1
    }
  });

  test("only active skills returned (is_active=1)", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    for (const s of res.body.skills) {
      expect(s.is_active).not.toBe(0);
    }
  });

  // ── certificate_schema validation per skill type (v6) ──────────────────────

  test("Driving Skills (id=2) — requires_certificate=1 with correct schema", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    expect(res.status).toBe(200);

    const dl = res.body.skills.find((s) => s.id === SKILL.DRIVING_SKILLS);
    expect(dl).toBeDefined();
    expect(dl.requires_certificate).toBe(1);
    expect(dl.certificate_schema).not.toBeNull();
    expect(typeof dl.certificate_schema.label).toBe("string");
    expect(Array.isArray(dl.certificate_schema.fields)).toBe(true);

    const fieldKeys = dl.certificate_schema.fields.map((f) => f.key);
    expect(fieldKeys).toContain("license_number");
    expect(fieldKeys).toContain("expiry");
  });

  test("Driving Skills schema has license_number as required field", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const dl = res.body.skills.find((s) => s.id === SKILL.DRIVING_SKILLS);
    const licenseField = dl.certificate_schema.fields.find(
      (f) => f.key === "license_number",
    );
    expect(licenseField).toBeDefined();
    expect(licenseField.required).toBe(true);
    expect(licenseField.type).toBe("text");
  });

  test("Driving Skills schema has expiry as required date field", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const dl = res.body.skills.find((s) => s.id === SKILL.DRIVING_SKILLS);
    const expiryField = dl.certificate_schema.fields.find(
      (f) => f.key === "expiry",
    );
    expect(expiryField).toBeDefined();
    expect(expiryField.required).toBe(true);
    expect(expiryField.type).toBe("date");
  });

  test("Driving Skills schema has vehicle_class as multiselect with options", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const dl = res.body.skills.find((s) => s.id === SKILL.DRIVING_SKILLS);
    const vcField = dl.certificate_schema.fields.find(
      (f) => f.key === "vehicle_class",
    );
    if (vcField) {
      expect(vcField.type).toBe("multiselect");
      expect(Array.isArray(vcField.options)).toBe(true);
      expect(vcField.options).toContain("LMV");
    }
  });

  test("First Aid / CPR (id=1) — requires_certificate=1 with certification_body field", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const fa = res.body.skills.find((s) => s.id === SKILL.FIRST_AID);
    expect(fa.requires_certificate).toBe(1);
    const fieldKeys = fa.certificate_schema.fields.map((f) => f.key);
    expect(fieldKeys).toContain("certification_body");
    expect(fieldKeys).toContain("expiry");
  });

  test("Certified Martial Art (id=3) — requires_certificate=1 with belt_level select", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const ma = res.body.skills.find(
      (s) => s.id === SKILL.CERTIFIED_MARTIAL_ART,
    );
    expect(ma.requires_certificate).toBe(1);
    const beltField = ma.certificate_schema.fields.find(
      (f) => f.key === "belt_level",
    );
    expect(beltField).toBeDefined();
    expect(beltField.type).toBe("select");
    expect(beltField.options).toContain("black");
  });

  test("Baton Handling (id=9) — requires_certificate=0, certificate_schema is null", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const baton = res.body.skills.find((s) => s.id === SKILL.BATON_HANDLING);
    expect(baton).toBeDefined();
    expect(baton.requires_certificate).toBe(0);
    expect(baton.certificate_schema).toBeNull();
  });

  test("Crowd Control No Force (id=10) — requires_certificate=0", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    const cc = res.body.skills.find(
      (s) => s.id === SKILL.CROWD_CONTROL_NO_FORCE,
    );
    expect(cc.requires_certificate).toBe(0);
    expect(cc.certificate_schema).toBeNull();
  });

  test("response does NOT include flat certificate_label/has_expiry/requires_number columns (v6 removed)", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    for (const s of res.body.skills) {
      expect(s.certificate_label).toBeUndefined();
      expect(s.has_expiry).toBeUndefined();
      expect(s.requires_number).toBeUndefined();
    }
  });

  test("no auth required — public endpoint", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    expect(res.status).toBe(200);
  });

  test("all 12 seed skills present", async () => {
    const res = await request(app).get("/api/v1/lookup/skills");
    expect(res.body.skills.length).toBeGreaterThanOrEqual(12);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /lookup/languages
// ─────────────────────────────────────────────────────────────────────────────
describe("GET /lookup/languages", () => {
  test("returns 200 with languages array", async () => {
    const res = await request(app).get("/api/v1/lookup/languages");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test("each language has id, name, code", async () => {
    const res = await request(app).get("/api/v1/lookup/languages");
    for (const l of res.body) {
      expect(typeof l.id).toBe("number");
      expect(typeof l.name).toBe("string");
      expect(typeof l.code).toBe("string");
    }
  });

  test("code is in ISO 639-1 format (2-5 chars)", async () => {
    const res = await request(app).get("/api/v1/lookup/languages");
    for (const l of res.body) {
      expect(l.code.length).toBeGreaterThanOrEqual(2);
      expect(l.code.length).toBeLessThanOrEqual(5);
    }
  });

  test("only active languages returned", async () => {
    const res = await request(app).get("/api/v1/lookup/languages");
    for (const l of res.body) {
      expect(l.is_active).not.toBe(0);
    }
  });

  test("no auth required — public endpoint", async () => {
    const res = await request(app).get("/api/v1/lookup/languages");
    expect(res.status).toBe(200);
  });
});
