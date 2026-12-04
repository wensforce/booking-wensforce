/*
  Warnings:

  - You are about to drop the column `fuel_type` on the `cars` table. All the data in the column will be lost.
  - You are about to drop the column `transmission` on the `cars` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `bookings` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NULL;

-- AlterTable
ALTER TABLE `cars` DROP COLUMN `fuel_type`,
    DROP COLUMN `transmission`,
    ADD COLUMN `cost_pricing` JSON NULL,
    ADD COLUMN `driver_allowance_per_day` INTEGER UNSIGNED NULL,
    ADD COLUMN `extra_hour_price` INTEGER UNSIGNED NULL,
    ADD COLUMN `extra_km_price` INTEGER UNSIGNED NULL,
    ADD COLUMN `night_allowance` INTEGER UNSIGNED NULL,
    ADD COLUMN `outstation_min_km_per_day` SMALLINT UNSIGNED NULL,
    ADD COLUMN `outstation_per_km` INTEGER UNSIGNED NULL,
    ADD COLUMN `pricing` JSON NULL,
    ADD COLUMN `review_flags` TEXT NULL,
    ADD COLUMN `source_photo_link` VARCHAR(500) NULL,
    ADD COLUMN `source_sheet` VARCHAR(80) NULL,
    ADD COLUMN `vendor_phone` VARCHAR(40) NULL,
    MODIFY `car_model` VARCHAR(150) NULL,
    MODIFY `brand_name` VARCHAR(100) NULL,
    MODIFY `year_of_manufacture` YEAR NULL;

-- AlterTable
ALTER TABLE `credit_history` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NULL;

-- AlterTable
ALTER TABLE `kyc` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NOT NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NOT NULL;

-- AlterTable
ALTER TABLE `unlocked_profiles` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NOT NULL;

-- CreateIndex
CREATE INDEX `cars_status_city_category_idx` ON `cars`(`status`, `city`, `category`);
