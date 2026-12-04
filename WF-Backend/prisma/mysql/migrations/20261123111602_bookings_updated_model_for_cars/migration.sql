-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `drop_address` VARCHAR(500) NULL,
    ADD COLUMN `km` INTEGER UNSIGNED NULL,
    ADD COLUMN `pickup_address` VARCHAR(500) NULL;
