/*
  Warnings:

  - Made the column `gender` on table `bodyguards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `gender` on table `security_guards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `gender` on table `vendors` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX `idx_rt_expires` ON `refresh_tokens`;

-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `address_city` VARCHAR(100) NULL,
    ADD COLUMN `address_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `address_line1` VARCHAR(255) NULL,
    ADD COLUMN `address_line2` VARCHAR(255) NULL,
    ADD COLUMN `address_pincode` VARCHAR(10) NULL,
    ADD COLUMN `address_state` VARCHAR(100) NULL,
    ADD COLUMN `approval_status` ENUM('not_approved', 'approved', 'blocked') NOT NULL DEFAULT 'not_approved',
    ADD COLUMN `approved_by` VARCHAR(100) NULL,
    ADD COLUMN `available_from` DATE NULL,
    ADD COLUMN `beard_style` ENUM('french_beard', 'clean_shaved', 'clean_shaved_moustache', 'sikh_kesh', 'tapered_beard', 'ducktail_beard', 'classic_trimmed') NULL,
    ADD COLUMN `biceps_inches` DECIMAL(5, 2) NULL,
    ADD COLUMN `chest_inches` DECIMAL(5, 2) NULL,
    ADD COLUMN `civilian` ENUM('Yes', 'No') NULL,
    ADD COLUMN `force_regiment_id` INTEGER UNSIGNED NULL,
    ADD COLUMN `hairstyle` ENUM('buzz_cut', 'fauji_crew_cut', 'ivy_league', 'flat_top', 'comb_over', 'tapper_fade', 'side_part', 'caesar_cut', 'bald', 'classic_groomed') NULL,
    ADD COLUMN `has_previous_employer` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `height_feet` TINYINT UNSIGNED NULL,
    ADD COLUMN `height_inches` TINYINT UNSIGNED NULL,
    ADD COLUMN `is_armed` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `is_convicted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `job_type` ENUM('permanent', 'temporary') NULL,
    ADD COLUMN `ncc` ENUM('Yes', 'No') NULL,
    ADD COLUMN `nss` ENUM('Yes', 'No') NULL,
    ADD COLUMN `permanent_address_line1` VARCHAR(255) NULL,
    ADD COLUMN `permanent_address_line2` VARCHAR(255) NULL,
    ADD COLUMN `permanent_city` VARCHAR(100) NULL,
    ADD COLUMN `permanent_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `permanent_pincode` VARCHAR(10) NULL,
    ADD COLUMN `permanent_state` VARCHAR(100) NULL,
    ADD COLUMN `preferred_city` VARCHAR(100) NULL,
    ADD COLUMN `preferred_latitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_longitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_state` VARCHAR(100) NULL,
    ADD COLUMN `previous_employer` VARCHAR(200) NULL,
    ADD COLUMN `price_per_day` INTEGER UNSIGNED NULL,
    ADD COLUMN `price_per_hour` INTEGER UNSIGNED NULL,
    ADD COLUMN `profile_photo_url` VARCHAR(500) NULL,
    ADD COLUMN `referred_by` VARCHAR(200) NULL,
    ADD COLUMN `shape` ENUM('1', '2', '3') NULL,
    ADD COLUMN `stomach` ENUM('1', '2', '3') NULL,
    ADD COLUMN `triceps` ENUM('yes', 'no', 'na') NULL,
    ADD COLUMN `vendor_id` INTEGER UNSIGNED NULL,
    ADD COLUMN `weight_kg` DECIMAL(5, 2) NULL,
    MODIFY `country_code` VARCHAR(5) NULL,
    MODIFY `gender` ENUM('male', 'female', 'other') NOT NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` MODIFY `device_type` ENUM('android', 'ios', 'web') NULL,
    MODIFY `device_id` VARCHAR(200) NULL,
    MODIFY `device_label` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `security_guards` ADD COLUMN `address_city` VARCHAR(100) NULL,
    ADD COLUMN `address_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `address_line1` VARCHAR(255) NULL,
    ADD COLUMN `address_line2` VARCHAR(255) NULL,
    ADD COLUMN `address_pincode` VARCHAR(10) NULL,
    ADD COLUMN `address_state` VARCHAR(100) NULL,
    ADD COLUMN `approval_status` ENUM('not_approved', 'approved', 'blocked') NOT NULL DEFAULT 'not_approved',
    ADD COLUMN `approved_by` VARCHAR(100) NULL,
    ADD COLUMN `available_from` DATE NULL,
    ADD COLUMN `beard_style` ENUM('french_beard', 'clean_shaved', 'clean_shaved_moustache', 'sikh_kesh', 'tapered_beard', 'ducktail_beard', 'classic_trimmed') NULL,
    ADD COLUMN `civilian` ENUM('Yes', 'No') NULL,
    ADD COLUMN `force_regiment_id` INTEGER UNSIGNED NULL,
    ADD COLUMN `has_previous_employer` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `height_feet` TINYINT UNSIGNED NULL,
    ADD COLUMN `height_inches` TINYINT UNSIGNED NULL,
    ADD COLUMN `is_armed` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `is_convicted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `job_type` ENUM('permanent', 'temporary') NULL,
    ADD COLUMN `ncc` ENUM('Yes', 'No') NULL,
    ADD COLUMN `nss` ENUM('Yes', 'No') NULL,
    ADD COLUMN `permanent_address_line1` VARCHAR(255) NULL,
    ADD COLUMN `permanent_address_line2` VARCHAR(255) NULL,
    ADD COLUMN `permanent_city` VARCHAR(100) NULL,
    ADD COLUMN `permanent_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `permanent_pincode` VARCHAR(10) NULL,
    ADD COLUMN `permanent_state` VARCHAR(100) NULL,
    ADD COLUMN `preferred_city` VARCHAR(100) NULL,
    ADD COLUMN `preferred_latitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_longitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_state` VARCHAR(100) NULL,
    ADD COLUMN `previous_employer` VARCHAR(200) NULL,
    ADD COLUMN `price_per_day` INTEGER UNSIGNED NULL,
    ADD COLUMN `price_per_hour` INTEGER UNSIGNED NULL,
    ADD COLUMN `profile_photo_url` VARCHAR(500) NULL,
    ADD COLUMN `referred_by` VARCHAR(200) NULL,
    ADD COLUMN `shape` ENUM('1', '2', '3') NULL,
    ADD COLUMN `stomach` ENUM('1', '2', '3') NULL,
    ADD COLUMN `vendor_id` INTEGER UNSIGNED NULL,
    ADD COLUMN `weight_kg` DECIMAL(5, 2) NULL,
    MODIFY `country_code` VARCHAR(5) NULL,
    MODIFY `gender` ENUM('male', 'female', 'other') NOT NULL;

-- AlterTable
ALTER TABLE `vendors` ADD COLUMN `current_address_line1` VARCHAR(255) NULL,
    ADD COLUMN `current_address_line2` VARCHAR(255) NULL,
    ADD COLUMN `current_city` VARCHAR(100) NULL,
    ADD COLUMN `current_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `current_pincode` VARCHAR(10) NULL,
    ADD COLUMN `current_state` VARCHAR(100) NULL,
    ADD COLUMN `device_id` VARCHAR(200) NULL,
    ADD COLUMN `device_type` ENUM('android', 'ios', 'web') NULL,
    ADD COLUMN `permanent_address_line1` VARCHAR(255) NULL,
    ADD COLUMN `permanent_address_line2` VARCHAR(255) NULL,
    ADD COLUMN `permanent_city` VARCHAR(100) NULL,
    ADD COLUMN `permanent_country` VARCHAR(80) NULL DEFAULT 'India',
    ADD COLUMN `permanent_pincode` VARCHAR(10) NULL,
    ADD COLUMN `permanent_state` VARCHAR(100) NULL,
    ADD COLUMN `preferred_city` VARCHAR(100) NULL,
    ADD COLUMN `preferred_latitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_longitude` DECIMAL(10, 7) NULL,
    ADD COLUMN `preferred_state` VARCHAR(100) NULL,
    ADD COLUMN `profile_photo_url` VARCHAR(500) NULL,
    ADD COLUMN `status` ENUM('pending', 'approved', 'rejected', 'blocked') NOT NULL DEFAULT 'pending',
    MODIFY `gender` ENUM('male', 'female', 'other') NOT NULL;

-- CreateTable
CREATE TABLE `weapons` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `weapons_name_key`(`name`),
    UNIQUE INDEX `weapons_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `force_regiments` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `force_regiments_name_key`(`name`),
    UNIQUE INDEX `force_regiments_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `skills` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `category` VARCHAR(60) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `skills_name_key`(`name`),
    UNIQUE INDEX `skills_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `languages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(80) NOT NULL,
    `code` CHAR(5) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `languages_name_key`(`name`),
    UNIQUE INDEX `languages_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bodyguard_weapons` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `bodyguard_id` INTEGER UNSIGNED NOT NULL,
    `weapon_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `bodyguard_weapons_bodyguard_id_weapon_id_key`(`bodyguard_id`, `weapon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bodyguard_skills` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `bodyguard_id` INTEGER UNSIGNED NOT NULL,
    `skill_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `bodyguard_skills_bodyguard_id_skill_id_key`(`bodyguard_id`, `skill_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bodyguard_languages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `bodyguard_id` INTEGER UNSIGNED NOT NULL,
    `language_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `bodyguard_languages_bodyguard_id_language_id_key`(`bodyguard_id`, `language_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bodyguard_photos` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `bodyguard_id` INTEGER UNSIGNED NOT NULL,
    `photo_url` VARCHAR(500) NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_guard_weapons` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `security_guard_id` INTEGER UNSIGNED NOT NULL,
    `weapon_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `security_guard_weapons_security_guard_id_weapon_id_key`(`security_guard_id`, `weapon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_guard_skills` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `security_guard_id` INTEGER UNSIGNED NOT NULL,
    `skill_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `security_guard_skills_security_guard_id_skill_id_key`(`security_guard_id`, `skill_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_guard_languages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `security_guard_id` INTEGER UNSIGNED NOT NULL,
    `language_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `security_guard_languages_security_guard_id_language_id_key`(`security_guard_id`, `language_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kyc` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `entity_type` ENUM('bodyguard', 'security_guard', 'vendor') NOT NULL,
    `entity_id` INTEGER UNSIGNED NOT NULL,
    `bank_account_number` VARCHAR(30) NULL,
    `bank_ifsc` VARCHAR(15) NULL,
    `bank_account_verified` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `pan_card_number` VARCHAR(10) NULL,
    `pan_card_image_url` VARCHAR(500) NULL,
    `pan_verified` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `aadhaar_number` VARCHAR(14) NULL,
    `aadhaar_front_url` VARCHAR(500) NULL,
    `aadhaar_back_url` VARCHAR(500) NULL,
    `aadhaar_verified` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `driving_license_number` VARCHAR(20) NULL,
    `driving_license_url` VARCHAR(500) NULL,
    `driving_license_expiry` DATE NULL,
    `driving_license_verified` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `upi_id` VARCHAR(100) NULL,
    `overall_verified` ENUM('pending', 'approved', 'rejected', 'partial') NOT NULL DEFAULT 'pending',
    `verified_by` INTEGER UNSIGNED NULL,
    `verified_at` DATETIME(3) NULL,
    `rejection_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `kyc_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    UNIQUE INDEX `idx_kyc_entity`(`entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cars` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `vendor_id` INTEGER UNSIGNED NOT NULL,
    `car_name` VARCHAR(150) NOT NULL,
    `car_model` VARCHAR(100) NOT NULL,
    `brand_name` VARCHAR(100) NOT NULL,
    `registration_number` VARCHAR(20) NOT NULL,
    `year_of_manufacture` YEAR NOT NULL,
    `category` ENUM('sedan', 'suv', 'c-suv', 'mpv', 'hatchback', 'limousine', 'lambo', 'saloon') NOT NULL,
    `seating_capacity` TINYINT UNSIGNED NOT NULL,
    `fuel_type` ENUM('cng', 'petrol', 'diesel', 'electric') NOT NULL,
    `transmission` ENUM('auto', 'manual', 'semi_auto') NOT NULL,
    `mileage_kmpl` DECIMAL(5, 2) NULL,
    `requested_price_per_day` INTEGER UNSIGNED NULL,
    `final_price_per_day` INTEGER UNSIGNED NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `rejection_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cars_registration_number_key`(`registration_number`),
    INDEX `idx_cars_vendor`(`vendor_id`),
    INDEX `idx_cars_status`(`status`),
    INDEX `idx_cars_category`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `car_photos` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `car_id` INTEGER UNSIGNED NOT NULL,
    `photo_url` VARCHAR(500) NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `idx_bodyguards_vendor_id` ON `bodyguards`(`vendor_id`);

-- CreateIndex
CREATE INDEX `idx_bodyguards_approval` ON `bodyguards`(`approval_status`);

-- CreateIndex
CREATE INDEX `idx_security_guards_vendor_id` ON `security_guards`(`vendor_id`);

-- CreateIndex
CREATE INDEX `idx_security_guards_approval` ON `security_guards`(`approval_status`);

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
ALTER TABLE `kyc` ADD CONSTRAINT `kyc_bodyguard_fk` FOREIGN KEY (`entity_id`) REFERENCES `bodyguards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kyc` ADD CONSTRAINT `kyc_security_guard_fk` FOREIGN KEY (`entity_id`) REFERENCES `security_guards`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kyc` ADD CONSTRAINT `kyc_vendor_fk` FOREIGN KEY (`entity_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cars` ADD CONSTRAINT `cars_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `car_photos` ADD CONSTRAINT `car_photos_car_id_fkey` FOREIGN KEY (`car_id`) REFERENCES `cars`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER TABLE `refresh_tokens` RENAME INDEX `idx_rt_entity` TO `refresh_tokens_entity_type_entity_id_idx`;
