ALTER TABLE `wishlist_items` ADD COLUMN `entity_id` VARCHAR(50) NULL AFTER `sub_category_id`;

DROP TABLE `refresh_tokens`;

CREATE TABLE `sessions` (
  `id` VARCHAR(50) NOT NULL,
  `session_hash` VARCHAR(255) NOT NULL,
  `entity_type` ENUM('bodyguard','security_guard','vendor','client','car') NOT NULL,
  `entity_id` VARCHAR(50) NOT NULL,
  `refresh_token` TEXT NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `is_revoked` BOOLEAN NOT NULL DEFAULT false,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `sessions_session_hash_key`(`session_hash`),
  INDEX `sessions_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
  INDEX `sessions_expires_at_idx`(`expires_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;