-- Drop onboarding lookup tables the client app no longer uses.
-- Bodyguard skills, languages, and KYC stay as JSON columns on `bodyguards`.

DROP TABLE `security_guard_weapons`;
DROP TABLE `security_guard_skills`;
DROP TABLE `security_guard_languages`;
DROP TABLE `kyc`;

ALTER TABLE `security_guards` DROP FOREIGN KEY `security_guards_force_regiment_id_fkey`;
DROP INDEX `security_guards_force_regiment_id_fkey` ON `security_guards`;
ALTER TABLE `security_guards` DROP COLUMN `force_regiment_id`;

DROP TABLE `weapons`;
DROP TABLE `force_regiments`;
DROP TABLE `skills`;
DROP TABLE `languages`;
