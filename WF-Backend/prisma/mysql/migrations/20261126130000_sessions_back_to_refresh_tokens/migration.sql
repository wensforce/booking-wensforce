-- DropTable
DROP TABLE IF EXISTS `sessions`;

-- CreateTable
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `id` VARCHAR(50) NOT NULL,
  `entity_type` ENUM('bodyguard','security_guard','vendor','client','car') NOT NULL,
  `entity_id` VARCHAR(50) NOT NULL,
  `token` VARCHAR(512) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `refresh_tokens_token_key`(`token`),
  INDEX `refresh_tokens_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
  INDEX `refresh_tokens_expires_at_idx`(`expires_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;