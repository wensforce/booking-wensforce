-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `credit` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `price` INTEGER NULL,
    ADD COLUMN `type` ENUM('free', 'paid', 'in_house') NOT NULL DEFAULT 'paid';

-- CreateTable
CREATE TABLE `credits` (
    `id` VARCHAR(50) NOT NULL,
    `start_range` INTEGER NOT NULL,
    `end_range` INTEGER NOT NULL,
    `credits` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `credits_start_range_end_range_idx`(`start_range`, `end_range`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
