/*
  Warnings:

  - A unique constraint covering the columns `[booking_id]` on the table `bookings` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[invoice_no]` on the table `bookings` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `booking_id` VARCHAR(20) NULL,
    ADD COLUMN `invoice_no` VARCHAR(30) NULL;

-- CreateTable
CREATE TABLE `counters` (
    `name` VARCHAR(50) NOT NULL,
    `value` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `bookings_booking_id_key` ON `bookings`(`booking_id`);

-- CreateIndex
CREATE UNIQUE INDEX `bookings_invoice_no_key` ON `bookings`(`invoice_no`);
