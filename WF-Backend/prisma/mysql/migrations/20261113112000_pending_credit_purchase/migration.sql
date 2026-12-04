CREATE TABLE `pending_credit_purchases` (
  `id` VARCHAR(50) NOT NULL,
  `client_id` VARCHAR(50) NOT NULL,
  `credits` INTEGER NOT NULL,
  `amount_paid_paise` INTEGER UNSIGNED NOT NULL,
  `cashfree_order_id` VARCHAR(100) NOT NULL,
  `payment_session_id` VARCHAR(255) NULL,
  `cashfree_payment_id` VARCHAR(100) NULL,
  `payment_status` ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
  `order_expires_at` DATETIME(3) NULL,
  `cashfree_webhook_payload` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `pending_credit_purchases_cashfree_order_id_key`(`cashfree_order_id`),
  INDEX `pending_credit_purchases_client_id_payment_status_idx`(`client_id`, `payment_status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `pending_credit_purchases` ADD CONSTRAINT `pending_credit_purchases_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
