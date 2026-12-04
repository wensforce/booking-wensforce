-- AlterTable
ALTER TABLE `payments` ADD COLUMN `order_expires_at` DATETIME(3) NULL,
    ADD COLUMN `payment_method` VARCHAR(50) NULL;
