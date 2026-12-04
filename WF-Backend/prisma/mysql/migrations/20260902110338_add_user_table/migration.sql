/*
  Warnings:

  - The values [other] on the enum `security_guards_gender` will be removed. If these variants are still used in the database, this will fail.
  - The values [other] on the enum `security_guards_gender` will be removed. If these variants are still used in the database, this will fail.
  - The values [other] on the enum `security_guards_gender` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterTable
ALTER TABLE `bodyguards` MODIFY `gender` ENUM('male', 'female') NOT NULL;

-- AlterTable
ALTER TABLE `kyc` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'user') NOT NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'user') NOT NULL;

-- AlterTable
ALTER TABLE `security_guards` MODIFY `gender` ENUM('male', 'female') NOT NULL;

-- AlterTable
ALTER TABLE `vendors` MODIFY `gender` ENUM('male', 'female') NOT NULL;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `first_name` VARCHAR(80) NOT NULL,
    `last_name` VARCHAR(80) NULL,
    `email` VARCHAR(180) NULL,
    `country_code` VARCHAR(5) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `gender` ENUM('male', 'female') NULL,
    `date_of_birth` DATE NULL,
    `profile_photo_url` VARCHAR(500) NULL,
    `current_address_line1` VARCHAR(255) NULL,
    `current_address_line2` VARCHAR(255) NULL,
    `current_city` VARCHAR(100) NULL,
    `current_state` VARCHAR(100) NULL,
    `current_country` VARCHAR(80) NOT NULL DEFAULT 'India',
    `current_pincode` VARCHAR(10) NULL,
    `status` ENUM('active', 'blocked', 'deleted') NOT NULL DEFAULT 'active',
    `current_stage` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `referred_by` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_phone_key`(`phone`),
    INDEX `users_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_secondary` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `credits` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_secondary_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_secondary` ADD CONSTRAINT `user_secondary_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `fk_rt_user` FOREIGN KEY (`entity_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
