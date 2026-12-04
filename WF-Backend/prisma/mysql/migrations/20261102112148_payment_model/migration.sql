/*
  Warnings:

  - A unique constraint covering the columns `[wishlist_item_id]` on the table `bookings` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX `bookings_cashfree_order_id_key` ON `bookings`;

-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `details` JSON NULL,
    ADD COLUMN `payment_id` VARCHAR(50) NULL,
    ADD COLUMN `product_type` VARCHAR(50) NULL,
    ADD COLUMN `wishlist_item_id` VARCHAR(50) NULL,
    MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NULL,
    MODIFY `entity_id` VARCHAR(50) NULL;

-- AlterTable
ALTER TABLE `wishlist_items` ADD COLUMN `payment_id` VARCHAR(50) NULL;

-- CreateTable
CREATE TABLE `payments` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `cashfree_order_id` VARCHAR(100) NOT NULL,
    `payment_session_id` VARCHAR(255) NULL,
    `cashfree_payment_id` VARCHAR(100) NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
    `amount` INTEGER UNSIGNED NOT NULL,
    `status` ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
    `paid_at` DATETIME(3) NULL,
    `cashfree_webhook_payload` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_cashfree_order_id_key`(`cashfree_order_id`),
    INDEX `payments_client_id_status_idx`(`client_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `bookings_wishlist_item_id_key` ON `bookings`(`wishlist_item_id`);

-- CreateIndex
CREATE INDEX `bookings_payment_id_idx` ON `bookings`(`payment_id`);

-- CreateIndex
CREATE INDEX `wishlist_items_payment_id_idx` ON `wishlist_items`(`payment_id`);

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishlist_items` ADD CONSTRAINT `wishlist_items_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
