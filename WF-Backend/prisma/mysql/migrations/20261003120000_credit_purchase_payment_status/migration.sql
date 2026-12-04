-- AlterTable
ALTER TABLE `credit_history`
    ADD COLUMN `payment_status` ENUM('pending', 'paid', 'failed', 'refunded') NULL,
    ADD COLUMN `order_expires_at` DATETIME(3) NULL,
    ADD COLUMN `cashfree_webhook_payload` JSON NULL;
