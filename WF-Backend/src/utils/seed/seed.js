import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";
import prisma from "../../config/db.js";
import { uploadBodyguardPhoto } from "../s3/s3.upload.bodyguard.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PHOTO_PATH = path.join(__dirname, "default-bodyguard.jpg");

/**
 * Uses `default-photo.jpg` when present; otherwise creates a neutral placeholder
 * on disk so you can replace it and re-run later.
 *
 * @returns {Promise<Buffer>}
 */
async function getDefaultPhotoBuffer() {
  if (fs.existsSync(DEFAULT_PHOTO_PATH)) {
    return fs.readFileSync(DEFAULT_PHOTO_PATH);
  }

  const buffer = await sharp({
    create: {
      width: 800,
      height: 800,
      channels: 3,
      background: { r: 36, g: 40, b: 48 },
    },
  })
    .jpeg({ quality: 85 })
    .toBuffer();

  await fs.promises.writeFile(DEFAULT_PHOTO_PATH, buffer);
  console.log(
    `Created placeholder ${DEFAULT_PHOTO_PATH} — replace with a real photo anytime and re-run.`,
  );

  return buffer;
}

async function main() {
    const fileBuffer = await getDefaultPhotoBuffer();
  
    // Upload once — using a fixed id like "default" instead of a real bodyguard id
    console.log("Uploading the default photo to S3...");
    const { blurredKey } = await uploadBodyguardPhoto("default", fileBuffer);
  
    console.log("Uploaded. Applying blurred key to all bodyguards...");
  
    const result = await prisma.bodyguard.updateMany({
      data: {
        photo_blurred_key: blurredKey,
      },
    });

    const guests = await prisma.guestBodyguard.updateMany({
      where: { locked: true, NOT: { type: "in_house" } },
      data: { photo_blurred_key: blurredKey },
    });
  
    console.log(`Done — updated ${result.count} bodyguard rows.`);
    console.log(`Done — updated ${guests.count} locked guest dummy rows.`);
    console.log("photo_blurred_key:", blurredKey);
  
    await prisma.$disconnect();
  }
  
  main().catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });