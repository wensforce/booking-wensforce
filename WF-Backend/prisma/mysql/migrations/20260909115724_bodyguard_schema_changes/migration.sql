/*
  Warnings:

  - You are about to drop the column `address_city` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `address_country` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `address_line1` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `address_line2` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `address_pincode` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `address_state` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `approval_status` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `approved_by` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `available_from` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `beard_style` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `biceps_inches` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `chest_inches` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `civilian` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `country_code` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `created_at` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `current_stage` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `date_of_birth` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `first_name` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `force_regiment_id` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `hairstyle` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `has_previous_employer` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `height_feet` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `height_inches` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `is_armed` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `is_convicted` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `job_type` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `last_name` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `ncc` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `nss` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_address_line1` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_address_line2` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_city` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_country` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_pincode` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `permanent_state` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `preferred_city` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `preferred_latitude` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `preferred_longitude` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `preferred_state` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `previous_employer` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `price_per_day` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `price_per_hour` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `profile_photo_url` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `referred_by` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `shape` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `stomach` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `triceps` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `updated_at` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `vendor_id` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `weight_kg` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to alter the column `email` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `VarChar(180)` to `VarChar(150)`.
  - You are about to alter the column `gender` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(6))` to `VarChar(10)`.
  - You are about to drop the `bodyguard_languages` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `bodyguard_photos` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `bodyguard_skills` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `bodyguard_weapons` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `name` to the `bodyguards` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `bodyguard_languages` DROP FOREIGN KEY `bodyguard_languages_bodyguard_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_languages` DROP FOREIGN KEY `bodyguard_languages_language_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_photos` DROP FOREIGN KEY `bodyguard_photos_bodyguard_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_skills` DROP FOREIGN KEY `bodyguard_skills_bodyguard_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_skills` DROP FOREIGN KEY `bodyguard_skills_skill_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_weapons` DROP FOREIGN KEY `bodyguard_weapons_bodyguard_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguard_weapons` DROP FOREIGN KEY `bodyguard_weapons_weapon_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguards` DROP FOREIGN KEY `bodyguards_force_regiment_id_fkey`;

-- DropForeignKey
ALTER TABLE `bodyguards` DROP FOREIGN KEY `bodyguards_vendor_id_fkey`;

-- DropIndex
DROP INDEX `bodyguards_approval_status_idx` ON `bodyguards`;

-- DropIndex
DROP INDEX `bodyguards_email_key` ON `bodyguards`;

-- DropIndex
DROP INDEX `bodyguards_force_regiment_id_fkey` ON `bodyguards`;

-- DropIndex
DROP INDEX `bodyguards_phone_key` ON `bodyguards`;

-- DropIndex
DROP INDEX `bodyguards_vendor_id_idx` ON `bodyguards`;

-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `address_city`,
    DROP COLUMN `address_country`,
    DROP COLUMN `address_line1`,
    DROP COLUMN `address_line2`,
    DROP COLUMN `address_pincode`,
    DROP COLUMN `address_state`,
    DROP COLUMN `approval_status`,
    DROP COLUMN `approved_by`,
    DROP COLUMN `available_from`,
    DROP COLUMN `beard_style`,
    DROP COLUMN `biceps_inches`,
    DROP COLUMN `chest_inches`,
    DROP COLUMN `civilian`,
    DROP COLUMN `country_code`,
    DROP COLUMN `created_at`,
    DROP COLUMN `current_stage`,
    DROP COLUMN `date_of_birth`,
    DROP COLUMN `first_name`,
    DROP COLUMN `force_regiment_id`,
    DROP COLUMN `hairstyle`,
    DROP COLUMN `has_previous_employer`,
    DROP COLUMN `height_feet`,
    DROP COLUMN `height_inches`,
    DROP COLUMN `is_armed`,
    DROP COLUMN `is_convicted`,
    DROP COLUMN `job_type`,
    DROP COLUMN `last_name`,
    DROP COLUMN `ncc`,
    DROP COLUMN `nss`,
    DROP COLUMN `permanent_address_line1`,
    DROP COLUMN `permanent_address_line2`,
    DROP COLUMN `permanent_city`,
    DROP COLUMN `permanent_country`,
    DROP COLUMN `permanent_pincode`,
    DROP COLUMN `permanent_state`,
    DROP COLUMN `phone`,
    DROP COLUMN `preferred_city`,
    DROP COLUMN `preferred_latitude`,
    DROP COLUMN `preferred_longitude`,
    DROP COLUMN `preferred_state`,
    DROP COLUMN `previous_employer`,
    DROP COLUMN `price_per_day`,
    DROP COLUMN `price_per_hour`,
    DROP COLUMN `profile_photo_url`,
    DROP COLUMN `referred_by`,
    DROP COLUMN `shape`,
    DROP COLUMN `stomach`,
    DROP COLUMN `triceps`,
    DROP COLUMN `updated_at`,
    DROP COLUMN `vendor_id`,
    DROP COLUMN `weight_kg`,
    ADD COLUMN `army_regime` VARCHAR(100) NULL,
    ADD COLUMN `available_from_date` DATE NULL,
    ADD COLUMN `avatar` VARCHAR(100) NULL,
    ADD COLUMN `consent` JSON NULL,
    ADD COLUMN `current_address` JSON NULL,
    ADD COLUMN `dob` DATE NULL,
    ADD COLUMN `experience` VARCHAR(20) NULL,
    ADD COLUMN `kyc` JSON NULL,
    ADD COLUMN `languages` JSON NULL,
    ADD COLUMN `name` VARCHAR(100) NOT NULL,
    ADD COLUMN `photo` TEXT NULL,
    ADD COLUMN `physique` JSON NULL,
    ADD COLUMN `preferred_job_locations` JSON NULL,
    ADD COLUMN `referral` JSON NULL,
    ADD COLUMN `skills` JSON NULL,
    MODIFY `email` VARCHAR(150) NULL,
    MODIFY `gender` VARCHAR(10) NULL;

-- DropTable
DROP TABLE `bodyguard_languages`;

-- DropTable
DROP TABLE `bodyguard_photos`;

-- DropTable
DROP TABLE `bodyguard_skills`;

-- DropTable
DROP TABLE `bodyguard_weapons`;
