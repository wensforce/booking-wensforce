/*
  Warnings:

  - You are about to drop the column `final_price_per_day` on the `cars` table. All the data in the column will be lost.
  - You are about to drop the column `mileage_kmpl` on the `cars` table. All the data in the column will be lost.
  - You are about to drop the column `registration_number` on the `cars` table. All the data in the column will be lost.
  - You are about to drop the column `rejection_reason` on the `cars` table. All the data in the column will be lost.
  - You are about to drop the column `requested_price_per_day` on the `cars` table. All the data in the column will be lost.
  - You are about to alter the column `category` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(12))` to `VarChar(80)`.
  - You are about to drop the `car_photos` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `car_photos` DROP FOREIGN KEY `car_photos_car_id_fkey`;

-- DropForeignKey
ALTER TABLE `cars` DROP FOREIGN KEY `cars_vendor_id_fkey`;

-- DropIndex
DROP INDEX `cars_category_idx` ON `cars`;

-- DropIndex
DROP INDEX `cars_registration_number_key` ON `cars`;

-- AlterTable
ALTER TABLE `cars` DROP COLUMN `final_price_per_day`,
    DROP COLUMN `mileage_kmpl`,
    DROP COLUMN `registration_number`,
    DROP COLUMN `rejection_reason`,
    DROP COLUMN `requested_price_per_day`,
    ADD COLUMN `city` VARCHAR(100) NULL,
    ADD COLUMN `cost_price` INTEGER UNSIGNED NULL,
    ADD COLUMN `images_key` JSON NULL,
    ADD COLUMN `photo_key` VARCHAR(1000) NULL,
    ADD COLUMN `selling_price` INTEGER UNSIGNED NULL,
    ADD COLUMN `state` VARCHAR(100) NULL,
    ADD COLUMN `sub_category` VARCHAR(80) NULL,
    ADD COLUMN `vendor_name` VARCHAR(170) NULL,
    MODIFY `vendor_id` VARCHAR(50) NULL,
    MODIFY `category` VARCHAR(80) NOT NULL,
    MODIFY `seating_capacity` TINYINT UNSIGNED NULL;

-- DropTable
DROP TABLE `car_photos`;

-- CreateIndex
CREATE INDEX `cars_category_sub_category_idx` ON `cars`(`category`, `sub_category`);

-- CreateIndex
CREATE INDEX `cars_city_idx` ON `cars`(`city`);

-- AddForeignKey
ALTER TABLE `cars` ADD CONSTRAINT `cars_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
