-- CreateTable
CREATE TABLE `bookings` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `cashfree_order_id` VARCHAR(100) NOT NULL,
    `payment_session_id` VARCHAR(255) NULL,
    `cashfree_payment_id` VARCHAR(100) NULL,
    `payment_method` VARCHAR(40) NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
    `amount` INTEGER UNSIGNED NOT NULL,
    `hours` DECIMAL(5, 2) NULL,
    `booking_start` DATETIME(3) NULL,
    `booking_end` DATETIME(3) NULL,
    `status` ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
    `payment_status` ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
    `cashfree_webhook_payload` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bookings_cashfree_order_id_key`(`cashfree_order_id`),
    INDEX `bookings_client_id_idx`(`client_id`),
    INDEX `bookings_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    INDEX `bookings_cashfree_order_id_idx`(`cashfree_order_id`),
    INDEX `bookings_cashfree_payment_id_idx`(`cashfree_payment_id`),
    INDEX `bookings_status_payment_status_idx`(`status`, `payment_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
