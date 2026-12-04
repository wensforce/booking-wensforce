/*
  Warnings:

  - You are about to drop the column `cashfree_order_id` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `cashfree_payment_id` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `cashfree_webhook_payload` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `currency` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `payment_method` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `payment_session_id` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `payment_status` on the `bookings` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX `bookings_cashfree_order_id_idx` ON `bookings`;

-- DropIndex
DROP INDEX `bookings_cashfree_payment_id_idx` ON `bookings`;

-- DropIndex
DROP INDEX `bookings_status_payment_status_idx` ON `bookings`;

-- AlterTable
ALTER TABLE `bookings` DROP COLUMN `cashfree_order_id`,
    DROP COLUMN `cashfree_payment_id`,
    DROP COLUMN `cashfree_webhook_payload`,
    DROP COLUMN `currency`,
    DROP COLUMN `payment_method`,
    DROP COLUMN `payment_session_id`,
    DROP COLUMN `payment_status`;

-- CreateIndex
CREATE INDEX `bookings_status_idx` ON `bookings`(`status`);
