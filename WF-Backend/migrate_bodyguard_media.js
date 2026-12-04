/**
 * Copies bodyguard media from Firebase URLs to S3 and rewrites the DB to S3 keys.
 *
 *   node --env-file=.env migrate_bodyguard_media.js --dry   preview only: no downloads, uploads or DB writes
 *   node --env-file=.env migrate_bodyguard_media.js         run for real
 *
 * Test on a few rows first (flags combine with --dry):
 *   --limit=1         only the first row that has a Firebase profile photo
 *   --id=BG_xxxxxxxx  only that one bodyguard
 *
 * Needs Node 18+ and:  npm i @aws-sdk/client-s3 @prisma/client
 * Env: DATABASE_URL, AWS_REGION, S3_BUCKET (+ AWS credentials)
 *
 * Safe to re-run: only values that still start with http(s):// are touched,
 * and keys are deterministic (same row -> same key).
 *
 * Layout (everything keyed by the bodyguard's DB id, never by phone number):
 *   Bodyguards/Unblurred/ProfilePic/{id}.{ext}              <- profile picture (photo_url)
 *   Bodyguards/Unblurred/Photos/{id}/{n}-{category}.{ext}   <- gallery photos (images)
 *   Bodyguards/Unblurred/Resumes/{id}.{ext}                 <- resume (resume_url)
 * photo_blurred_key is left untouched (every row already has a default key).
 */
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// Prisma 7 requires a driver adapter. DATABASE_URL is mysql://, which the
// mariadb parser rejects, so pass a parsed config the same way src/config/db.js does.
const dbUrl = new URL(process.env.DATABASE_URL);
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: dbUrl.hostname,
    port: Number(dbUrl.port || 3306),
    user: decodeURIComponent(dbUrl.username),
    password: decodeURIComponent(dbUrl.password),
    database: dbUrl.pathname.replace(/^\//, ""),
  }),
});
const s3 = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.AWS_S3_BUCKET;
const DRY = process.argv.includes("--dry");
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ONLY_ID = arg("id");
const LIMIT = arg("limit") ? Number(arg("limit")) : undefined;
if (LIMIT !== undefined && !(Number.isInteger(LIMIT) && LIMIT > 0)) throw new Error("--limit must be a positive integer");

// Folder prefixes: change them here if you want different names.
const PREFIX = {
  profile: "Bodyguards/Unblurred/ProfilePic",
  photos: "Bodyguards/Unblurred/Photos",
  resume: "Bodyguards/Unblurred/Resumes",
};

const EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

const isHttp = (v) => typeof v === "string" && /^https?:\/\//i.test(v);
const clean = (u) => u.replace(/&amp;/g, "&").trim();
const slug = (s) =>
  String(s || "photo").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "photo";

async function download(url) {
  const res = await fetch(clean(url));
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const type = (res.headers.get("content-type") || "").split(";")[0].trim();
  const buf = Buffer.from(await res.arrayBuffer());
  let ext = EXT[type];
  if (!ext) {
    const m = new URL(clean(url)).pathname.match(/\.([a-z0-9]{2,5})$/i);
    ext = m ? m[1].toLowerCase() : "bin";
  }
  return { buf, type: type || "application/octet-stream", ext };
}

async function put(key, body, type) {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: type,
      ContentDisposition: "inline",
    })
  );
}

/** Download from Firebase, upload to S3. Returns { key, buf } or null (failure is logged). */
async function move(r, field, url, keyNoExt, log) {
  try {
    const { buf, type, ext } = await download(url);
    const key = `${keyNoExt}.${ext}`;
    await put(key, buf, type);
    log.push({ id: r.id, field, from: url, key });
    return { key, buf };
  } catch (e) {
    log.push({ id: r.id, field, from: url, error: e.message });
    return null;
  }
}

async function main() {
  if (!DRY && !BUCKET) throw new Error("Set S3_BUCKET");

  const rows = await prisma.bodyguard.findMany({
    where: ONLY_ID ? { id: ONLY_ID } : LIMIT ? { photo_url: { startsWith: "http" } } : undefined,
    orderBy: { id: "asc" },
    take: ONLY_ID ? undefined : LIMIT,
    select: { id: true, photo_url: true, images: true, resume_url: true },
  });
  if (ONLY_ID || LIMIT) console.log("Selected:", rows.map((r) => r.id).join(", ") || "(no rows matched)");
  const log = [];
  let n = 0;

  for (const r of rows) {
    const profileKey = `${PREFIX.profile}/${r.id}`;
    const photosBase = `${PREFIX.photos}/${r.id}`;
    const resumeKey = `${PREFIX.resume}/${r.id}`;
    const data = {};

    // 1. main photo
    if (isHttp(r.photo_url)) {
      if (DRY) {
        log.push({ id: r.id, field: "photo_url", from: r.photo_url, key: `${profileKey}.*` });
      } else {
        const out = await move(r, "photo_url", r.photo_url, profileKey, log);
        if (out) data.photo_url = out.key;
      }
    }

    // 2. gallery: [{category, url}] -> [{category, key}] (failed items keep their old url)
    if (Array.isArray(r.images) && r.images.some((i) => isHttp(i && i.url))) {
      const out = [];
      for (const [i, item] of r.images.entries()) {
        if (!(item && isHttp(item.url))) {
          out.push(item);
          continue;
        }
        if (DRY) {
          log.push({ id: r.id, field: "images", from: item.url, key: `${photosBase}/${i + 1}-${slug(item.category)}.*` });
          out.push(item);
          continue;
        }
        const moved = await move(r, "images", item.url, `${photosBase}/${i + 1}-${slug(item.category)}`, log);
        out.push(moved ? { category: item.category ?? null, key: moved.key } : item);
      }
      if (!DRY) data.images = out;
    }

    // 3. resume
    if (isHttp(r.resume_url)) {
      if (DRY) {
        log.push({ id: r.id, field: "resume_url", from: r.resume_url, key: `${resumeKey}.*` });
      } else {
        const moved = await move(r, "resume_url", r.resume_url, resumeKey, log);
        if (moved) data.resume_url = moved.key;
      }
    }

    // DB write only for what actually reached S3
    if (!DRY && Object.keys(data).length) {
      // select id only: update() reads the whole row back, and the 2 test rows have category "test",
      // which Prisma cannot parse as the BodyguardCategory enum
      await prisma.bodyguard.update({ where: { id: r.id }, data, select: { id: true } });
    }

    if (++n % 25 === 0) console.log(`${n}/${rows.length} rows`);
  }

  const failed = log.filter((l) => l.error);
  const file = `migration-log-${DRY ? "dry" : "run"}-${Date.now()}.json`;
  fs.writeFileSync(file, JSON.stringify(log, null, 2));
  console.log(
    `${DRY ? "DRY RUN: " : ""}rows ${rows.length}, items ${log.length}, failed ${failed.length}. Log: ${file}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());