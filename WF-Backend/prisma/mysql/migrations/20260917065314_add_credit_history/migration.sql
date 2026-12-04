-- CreateTable
CREATE TABLE `credit_history` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `credits_spent` INTEGER NOT NULL,
    `balance_after` INTEGER NOT NULL,
    `type` ENUM('profile_unlock', 'browse_pagination') NOT NULL,
    `product` ENUM('bodyguard', 'car', 'security_guard') NOT NULL,
    `category` ENUM('permanent', 'event') NULL,
    `page` INTEGER UNSIGNED NULL,
    `city` VARCHAR(100) NULL,
    `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NULL,
    `entity_id` VARCHAR(50) NULL,
    `unlocked_profile_id` VARCHAR(50) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `credit_history_unlocked_profile_id_key`(`unlocked_profile_id`),
    INDEX `credit_history_client_id_created_at_idx`(`client_id`, `created_at`),
    INDEX `credit_history_client_id_type_idx`(`client_id`, `type`),
    INDEX `credit_history_client_id_product_category_idx`(`client_id`, `product`, `category`),
    INDEX `credit_history_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `credit_history` ADD CONSTRAINT `credit_history_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_history` ADD CONSTRAINT `credit_history_unlocked_profile_id_fkey` FOREIGN KEY (`unlocked_profile_id`) REFERENCES `unlocked_profiles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
