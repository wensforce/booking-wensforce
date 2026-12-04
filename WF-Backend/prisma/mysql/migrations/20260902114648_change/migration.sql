/*
  Warnings:

  - The primary key for the `bodyguard_languages` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `language_id` on the `bodyguard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `bodyguard_photos` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `bodyguard_skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `skill_id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `bodyguard_weapons` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `weapon_id` on the `bodyguard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `bodyguards` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `force_regiment_id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `vendor_id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `car_photos` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `car_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `car_id` on the `car_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `cars` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `vendor_id` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `force_regiments` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `force_regiments` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `kyc` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `entity_id` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `verified_by` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `languages` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `refresh_tokens` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `refresh_tokens` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `entity_id` on the `refresh_tokens` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `security_guard_languages` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `security_guard_id` on the `security_guard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `language_id` on the `security_guard_languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `security_guard_skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `security_guard_id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `skill_id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `security_guard_weapons` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `security_guard_id` on the `security_guard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `weapon_id` on the `security_guard_weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `security_guards` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `force_regiment_id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to alter the column `vendor_id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `vendors` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `vendors` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - The primary key for the `weapons` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `VarChar(50)`.
  - You are about to drop the `user_secondary` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `users` table. If the table is not empty, all the data it contains will be lost.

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

-- DropForeignKey
ALTER TABLE `car_photos` DROP FOREIGN KEY `car_photos_car_id_fkey`;

-- DropForeignKey
ALTER TABLE `cars` DROP FOREIGN KEY `cars_vendor_id_fkey`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_bodyguard`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_security_guard`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_user`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_vendor`;

-- DropForeignKey
ALTER TABLE `security_guard_languages` DROP FOREIGN KEY `security_guard_languages_language_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guard_languages` DROP FOREIGN KEY `security_guard_languages_security_guard_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guard_skills` DROP FOREIGN KEY `security_guard_skills_security_guard_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guard_skills` DROP FOREIGN KEY `security_guard_skills_skill_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guard_weapons` DROP FOREIGN KEY `security_guard_weapons_security_guard_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guard_weapons` DROP FOREIGN KEY `security_guard_weapons_weapon_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guards` DROP FOREIGN KEY `security_guards_force_regiment_id_fkey`;

-- DropForeignKey
ALTER TABLE `security_guards` DROP FOREIGN KEY `security_guards_vendor_id_fkey`;

-- DropForeignKey
ALTER TABLE `user_secondary` DROP FOREIGN KEY `user_secondary_user_id_fkey`;

-- DropIndex
DROP INDEX `bodyguard_languages_language_id_fkey` ON `bodyguard_languages`;

-- DropIndex
DROP INDEX `bodyguard_photos_bodyguard_id_fkey` ON `bodyguard_photos`;

-- DropIndex
DROP INDEX `bodyguard_skills_skill_id_fkey` ON `bodyguard_skills`;

-- DropIndex
DROP INDEX `bodyguard_weapons_weapon_id_fkey` ON `bodyguard_weapons`;

-- DropIndex
DROP INDEX `bodyguards_force_regiment_id_fkey` ON `bodyguards`;

-- DropIndex
DROP INDEX `car_photos_car_id_fkey` ON `car_photos`;

-- DropIndex
DROP INDEX `fk_rt_user` ON `refresh_tokens`;

-- DropIndex
DROP INDEX `security_guard_languages_language_id_fkey` ON `security_guard_languages`;

-- DropIndex
DROP INDEX `security_guard_skills_skill_id_fkey` ON `security_guard_skills`;

-- DropIndex
DROP INDEX `security_guard_weapons_weapon_id_fkey` ON `security_guard_weapons`;

-- DropIndex
DROP INDEX `security_guards_force_regiment_id_fkey` ON `security_guards`;

-- AlterTable
ALTER TABLE `bodyguard_languages` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `bodyguard_id` VARCHAR(50) NOT NULL,
    MODIFY `language_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguard_photos` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `bodyguard_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguard_skills` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `bodyguard_id` VARCHAR(50) NOT NULL,
    MODIFY `skill_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguard_weapons` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `bodyguard_id` VARCHAR(50) NOT NULL,
    MODIFY `weapon_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguards` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `force_regiment_id` VARCHAR(50) NULL,
    MODIFY `vendor_id` VARCHAR(50) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `car_photos` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `car_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `cars` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `vendor_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `force_regiments` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `kyc` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `entity_id` VARCHAR(50) NOT NULL,
    MODIFY `verified_by` VARCHAR(50) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `languages` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `refresh_tokens` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `entity_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guard_languages` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `security_guard_id` VARCHAR(50) NOT NULL,
    MODIFY `language_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guard_skills` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `security_guard_id` VARCHAR(50) NOT NULL,
    MODIFY `skill_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guard_weapons` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `security_guard_id` VARCHAR(50) NOT NULL,
    MODIFY `weapon_id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guards` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    MODIFY `force_regiment_id` VARCHAR(50) NULL,
    MODIFY `vendor_id` VARCHAR(50) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `skills` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `vendors` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `weapons` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(50) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- DropTable
DROP TABLE `user_secondary`;

-- DropTable
DROP TABLE `users`;

-- CreateTable
CREATE TABLE `clients` (
    `id` VARCHAR(50) NOT NULL,
    `first_name` VARCHAR(80) NOT NULL,
    `last_name` VARCHAR(80) NOT NULL,
    `email` VARCHAR(180) NULL,
    `country_code` VARCHAR(5) NULL,
    `phone` VARCHAR(20) NOT NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `country` VARCHAR(80) NULL,
    `pincode` VARCHAR(10) NULL,
    `status` ENUM('active', 'blocked', 'deleted') NOT NULL DEFAULT 'active',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `clients_email_key`(`email`),
    UNIQUE INDEX `clients_phone_key`(`phone`),
    INDEX `clients_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `client_secondary` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `credits` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `client_secondary_client_id_key`(`client_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `client_secondary` ADD CONSTRAINT `client_secondary_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguards` ADD CONSTRAINT `bodyguards_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguards` ADD CONSTRAINT `bodyguards_force_regiment_id_fkey` FOREIGN KEY (`force_regiment_id`) REFERENCES `force_regiments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_weapons` ADD CONSTRAINT `bodyguard_weapons_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_weapons` ADD CONSTRAINT `bodyguard_weapons_weapon_id_fkey` FOREIGN KEY (`weapon_id`) REFERENCES `weapons`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_skills` ADD CONSTRAINT `bodyguard_skills_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_skills` ADD CONSTRAINT `bodyguard_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_languages` ADD CONSTRAINT `bodyguard_languages_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_languages` ADD CONSTRAINT `bodyguard_languages_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_photos` ADD CONSTRAINT `bodyguard_photos_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guards` ADD CONSTRAINT `security_guards_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guards` ADD CONSTRAINT `security_guards_force_regiment_id_fkey` FOREIGN KEY (`force_regiment_id`) REFERENCES `force_regiments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_weapons` ADD CONSTRAINT `security_guard_weapons_security_guard_id_fkey` FOREIGN KEY (`security_guard_id`) REFERENCES `security_guards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_weapons` ADD CONSTRAINT `security_guard_weapons_weapon_id_fkey` FOREIGN KEY (`weapon_id`) REFERENCES `weapons`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_skills` ADD CONSTRAINT `security_guard_skills_security_guard_id_fkey` FOREIGN KEY (`security_guard_id`) REFERENCES `security_guards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_skills` ADD CONSTRAINT `security_guard_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_languages` ADD CONSTRAINT `security_guard_languages_security_guard_id_fkey` FOREIGN KEY (`security_guard_id`) REFERENCES `security_guards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_languages` ADD CONSTRAINT `security_guard_languages_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cars` ADD CONSTRAINT `cars_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `car_photos` ADD CONSTRAINT `car_photos_car_id_fkey` FOREIGN KEY (`car_id`) REFERENCES `cars`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_bodyguard` FOREIGN KEY (`entity_id`) REFERENCES `bodyguards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_security_guard` FOREIGN KEY (`entity_id`) REFERENCES `security_guards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_vendor` FOREIGN KEY (`entity_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_client` FOREIGN KEY (`entity_id`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
