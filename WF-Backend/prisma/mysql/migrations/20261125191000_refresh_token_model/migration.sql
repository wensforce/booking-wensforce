-- Refresh tokens live in one table, one row per browser or phone.
-- Sessions are no longer used.

ALTER TABLE `clients` DROP COLUMN `refresh_tokens`;
ALTER TABLE `vendors` DROP COLUMN `refresh_tokens`;
ALTER TABLE `bodyguards` DROP COLUMN `refresh_tokens`;
ALTER TABLE `security_guards` DROP COLUMN `refresh_tokens`;

DROP TABLE IF EXISTS `sessions`;
DROP TABLE IF EXISTS `refresh_tokens`;

CREATE TABLE `refresh_tokens` (
  `id` VARCHAR(50) NOT NULL,
  `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client', 'car') NOT NULL,
  `entity_id` VARCHAR(50) NOT NULL,
  `token` VARCHAR(512) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `refresh_tokens_token_key` (`token`),
  KEY `refresh_tokens_entity_type_entity_id_idx` (`entity_type`, `entity_id`),
  KEY `refresh_tokens_expires_at_idx` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
