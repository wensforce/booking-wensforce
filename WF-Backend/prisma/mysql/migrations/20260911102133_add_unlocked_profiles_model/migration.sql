-- CreateTable
CREATE TABLE `unlocked_profiles` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `credits_spent` INTEGER NOT NULL,
    `unlocked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `unlocked_profiles_client_id_idx`(`client_id`),
    INDEX `unlocked_profiles_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    UNIQUE INDEX `unlocked_profiles_client_id_entity_type_entity_id_key`(`client_id`, `entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `unlocked_profiles` ADD CONSTRAINT `unlocked_profiles_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
