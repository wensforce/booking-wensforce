import { env } from "./env.js";

const isTest = env.NODE_ENV === "test";
let prisma;

if (isTest) {
  prisma = globalThis.__prismaMock;
  if (!prisma) {
    throw new Error(
      "globalThis.__prismaMock is not set. " +
        "Ensure jest.setup.js is listed in jest.config.js → setupFiles.",
    );
  }
} else {
  const { PrismaClient } = await import("@prisma/client");
  const { PrismaMariaDb } = await import("@prisma/adapter-mariadb"); // capital D, lowercase b

  // mariadb's connection-string parser only accepts a 'mariadb://' scheme,
  // but DATABASE_URL is 'mysql://' (correct for Prisma's MySQL provider).
  // Pass a parsed config object instead, so no string-scheme parsing happens.
  const url = new URL(env.DATABASE_URL);

  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
  });

  prisma = new PrismaClient({ adapter });
}

export { prisma };
export default prisma;
