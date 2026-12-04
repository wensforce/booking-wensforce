/**
 * jest.setup.js
 * Runs after Jest's test framework is loaded, before each test file.
 * Registered via jest.config.js → setupFilesAfterEnv.
 *
 * 1. Sets NODE_ENV=test so db.js and other modules activate their
 *    test-mode branches when they are first imported by a test file.
 * 2. Loads .env so DATABASE_*, REDIS_*, JWT_* and TEST_OTP vars are
 *    available without the server.js dotenv/config bootstrap.
 * 3. Creates the global Prisma mock that db.js reads in test mode.
 */

// NODE_ENV must be set before any module that branches on it is imported.
// jest.setup.js itself runs before the test file's imports, so setting it
// here is safe.
process.env.NODE_ENV = 'test';

import 'dotenv/config';
import { createPrismaMock } from './src/tests/helpers/prismaMock.js';

globalThis.__prismaMock = createPrismaMock();