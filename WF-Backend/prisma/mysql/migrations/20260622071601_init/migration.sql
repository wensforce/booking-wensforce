/*
  Warnings:

  - The primary key for the `bodyguard_photos` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `bodyguard_skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `bodyguard_id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `skill_id` on the `bodyguard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `bodyguards` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `force_regiment_id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `vendor_id` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `car_photos` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `car_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `car_id` on the `car_photos` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `cars` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `vendor_id` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `force_regiments` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `force_regiments` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `kyc` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `entity_id` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `verified_by` on the `kyc` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `languages` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `languages` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `refresh_tokens` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `refresh_tokens` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `entity_id` on the `refresh_tokens` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `security_guard_skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `security_guard_id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `skill_id` on the `security_guard_skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `security_guards` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `force_regiment_id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to alter the column `vendor_id` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `skills` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `skills` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `vendors` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `vendors` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - The primary key for the `weapons` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `id` on the `weapons` table. The data in that column could be lost. The data in that column will be cast from `UnsignedInt` to `Char(36)`.
  - You are about to drop the `bodyguard_languages` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `bodyguard_weapons` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `security_guard_languages` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `security_guard_weapons` table. If the table is not empty, all the data it contains will be lost.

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

-- DropIndex
DROP INDEX `bodyguard_photos_bodyguard_id_fkey` ON `bodyguard_photos`;

-- DropIndex
DROP INDEX `bodyguard_skills_skill_id_fkey` ON `bodyguard_skills`;

-- DropIndex
DROP INDEX `bodyguards_force_regiment_id_fkey` ON `bodyguards`;

-- DropIndex
DROP INDEX `car_photos_car_id_fkey` ON `car_photos`;

-- DropIndex
DROP INDEX `fk_rt_vendor` ON `refresh_tokens`;

-- DropIndex
DROP INDEX `security_guard_skills_skill_id_fkey` ON `security_guard_skills`;

-- DropIndex
DROP INDEX `security_guards_force_regiment_id_fkey` ON `security_guards`;

-- AlterTable
ALTER TABLE `bodyguard_photos` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `bodyguard_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguard_skills` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `bodyguard_id` CHAR(36) NOT NULL,
    MODIFY `skill_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bodyguards` DROP PRIMARY KEY,
    ADD COLUMN `language_ids` JSON NULL,
    ADD COLUMN `weapon_ids` JSON NULL,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `force_regiment_id` CHAR(36) NULL,
    MODIFY `vendor_id` CHAR(36) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `car_photos` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `car_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `cars` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `vendor_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `force_regiments` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `kyc` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `entity_id` CHAR(36) NOT NULL,
    MODIFY `verified_by` CHAR(36) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `languages` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `refresh_tokens` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `entity_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guard_skills` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `security_guard_id` CHAR(36) NOT NULL,
    MODIFY `skill_id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `security_guards` DROP PRIMARY KEY,
    ADD COLUMN `language_ids` JSON NULL,
    ADD COLUMN `weapon_ids` JSON NULL,
    MODIFY `id` CHAR(36) NOT NULL,
    MODIFY `force_regiment_id` CHAR(36) NULL,
    MODIFY `vendor_id` CHAR(36) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `skills` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `vendors` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `weapons` DROP PRIMARY KEY,
    MODIFY `id` CHAR(36) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- DropTable
DROP TABLE `bodyguard_languages`;

-- DropTable
DROP TABLE `bodyguard_weapons`;

-- DropTable
DROP TABLE `security_guard_languages`;

-- DropTable
DROP TABLE `security_guard_weapons`;

-- AddForeignKey
ALTER TABLE `bodyguards` ADD CONSTRAINT `bodyguards_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguards` ADD CONSTRAINT `bodyguards_force_regiment_id_fkey` FOREIGN KEY (`force_regiment_id`) REFERENCES `force_regiments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_skills` ADD CONSTRAINT `bodyguard_skills_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_skills` ADD CONSTRAINT `bodyguard_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bodyguard_photos` ADD CONSTRAINT `bodyguard_photos_bodyguard_id_fkey` FOREIGN KEY (`bodyguard_id`) REFERENCES `bodyguards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guards` ADD CONSTRAINT `security_guards_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guards` ADD CONSTRAINT `security_guards_force_regiment_id_fkey` FOREIGN KEY (`force_regiment_id`) REFERENCES `force_regiments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_skills` ADD CONSTRAINT `security_guard_skills_security_guard_id_fkey` FOREIGN KEY (`security_guard_id`) REFERENCES `security_guards`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_guard_skills` ADD CONSTRAINT `security_guard_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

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
