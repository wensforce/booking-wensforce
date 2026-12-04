/*
  Warnings:

  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `driving_license_expiry` on the `kyc` table. All the data in the column will be lost.
  - You are about to drop the column `driving_license_number` on the `kyc` table. All the data in the column will be lost.
  - You are about to drop the column `driving_license_url` on the `kyc` table. All the data in the column will be lost.
  - You are about to drop the column `driving_license_verified` on the `kyc` table. All the data in the column will be lost.
  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - The values [Yes,No] on the enum `security_guards_nss` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `updated_at` to the `bodyguard_skills` table without a default value. This is not possible if the table is not empty.
  - Made the column `country_code` on table `bodyguards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `address_country` on table `bodyguards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `permanent_country` on table `bodyguards` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `updated_at` to the `security_guard_skills` table without a default value. This is not possible if the table is not empty.
  - Made the column `country_code` on table `security_guards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `address_country` on table `security_guards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `permanent_country` on table `security_guards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `current_country` on table `vendors` required. This step will fail if there are existing NULL values in that column.
  - Made the column `permanent_country` on table `vendors` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE `kyc` DROP FOREIGN KEY `kyc_bodyguard_fk`;

-- DropForeignKey
ALTER TABLE `kyc` DROP FOREIGN KEY `kyc_security_guard_fk`;

-- DropForeignKey
ALTER TABLE `kyc` DROP FOREIGN KEY `kyc_vendor_fk`;

-- DropIndex
DROP INDEX `kyc_vendor_fk` ON `kyc`;

-- AlterTable
ALTER TABLE `bodyguard_skills` ADD COLUMN `certificate_url` VARCHAR(500) NULL,
    ADD COLUMN `certificate_verified` ENUM('pending', 'approved', 'rejected') NULL DEFAULT 'pending',
    ADD COLUMN `extra_details` JSON NULL,
    ADD COLUMN `rejection_note` VARCHAR(300) NULL,
    ADD COLUMN `updated_at` DATETIME(3) NOT NULL,
    ADD COLUMN `verified_at` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `bodyguards` MODIFY `country_code` VARCHAR(5) NOT NULL,
    MODIFY `address_country` VARCHAR(80) NOT NULL DEFAULT 'India',
    MODIFY `civilian` ENUM('yes', 'no') NULL,
    MODIFY `ncc` ENUM('yes', 'no') NULL,
    MODIFY `nss` ENUM('yes', 'no') NULL,
    MODIFY `permanent_country` VARCHAR(80) NOT NULL DEFAULT 'India';

-- AlterTable
ALTER TABLE `kyc` DROP COLUMN `driving_license_expiry`,
    DROP COLUMN `driving_license_number`,
    DROP COLUMN `driving_license_url`,
    DROP COLUMN `driving_license_verified`;

-- AlterTable
ALTER TABLE `security_guard_skills` ADD COLUMN `certificate_url` VARCHAR(500) NULL,
    ADD COLUMN `certificate_verified` ENUM('pending', 'approved', 'rejected') NULL DEFAULT 'pending',
    ADD COLUMN `extra_details` JSON NULL,
    ADD COLUMN `rejection_note` VARCHAR(300) NULL,
    ADD COLUMN `updated_at` DATETIME(3) NOT NULL,
    ADD COLUMN `verified_at` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `security_guards` MODIFY `country_code` VARCHAR(5) NOT NULL,
    MODIFY `address_country` VARCHAR(80) NOT NULL DEFAULT 'India',
    MODIFY `civilian` ENUM('yes', 'no') NULL,
    MODIFY `ncc` ENUM('yes', 'no') NULL,
    MODIFY `nss` ENUM('yes', 'no') NULL,
    MODIFY `permanent_country` VARCHAR(80) NOT NULL DEFAULT 'India';

-- AlterTable
ALTER TABLE `skills` ADD COLUMN `certificate_schema` JSON NULL,
    ADD COLUMN `requires_certificate` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `vendors` MODIFY `current_country` VARCHAR(80) NOT NULL DEFAULT 'India',
    MODIFY `permanent_country` VARCHAR(80) NOT NULL DEFAULT 'India';

-- CreateIndex
CREATE INDEX `bodyguard_skills_certificate_verified_idx` ON `bodyguard_skills`(`certificate_verified`);

-- CreateIndex
CREATE INDEX `security_guard_skills_certificate_verified_idx` ON `security_guard_skills`(`certificate_verified`);

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_bodyguard` FOREIGN KEY (`entity_id`) REFERENCES `bodyguards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_security_guard` FOREIGN KEY (`entity_id`) REFERENCES `security_guards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_vendor` FOREIGN KEY (`entity_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER TABLE `bodyguards` RENAME INDEX `idx_bodyguards_approval` TO `bodyguards_approval_status_idx`;

-- RenameIndex
ALTER TABLE `bodyguards` RENAME INDEX `idx_bodyguards_vendor_id` TO `bodyguards_vendor_id_idx`;

-- RenameIndex
ALTER TABLE `cars` RENAME INDEX `idx_cars_category` TO `cars_category_idx`;

-- RenameIndex
ALTER TABLE `cars` RENAME INDEX `idx_cars_status` TO `cars_status_idx`;

-- RenameIndex
ALTER TABLE `cars` RENAME INDEX `idx_cars_vendor` TO `cars_vendor_id_idx`;

-- RenameIndex
ALTER TABLE `kyc` RENAME INDEX `idx_kyc_entity` TO `kyc_entity_type_entity_id_key`;

-- RenameIndex
ALTER TABLE `security_guards` RENAME INDEX `idx_security_guards_approval` TO `security_guards_approval_status_idx`;

-- RenameIndex
ALTER TABLE `security_guards` RENAME INDEX `idx_security_guards_vendor_id` TO `security_guards_vendor_id_idx`;
